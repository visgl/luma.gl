// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  type GLTFMaterialPostprocessed,
  type GLTFMeshPostprocessed,
  type GLTFNodePostprocessed,
  type GLTFPostprocessed
} from '../types/gltf-postprocessed-schema';
import {Matrix4} from '@math.gl/core/matrix';
import {assert, Device, type Texture, type Buffer} from '@luma.gl/core/api';
import {
  decodeMorphTargetAttribute,
  Geometry,
  GeometryAttribute,
  type ModelProps,
  type MorphTargetAttributes
} from '@luma.gl/engine/api';
import {Material, MaterialFactory} from '@luma.gl/engine/materials';
import {makeGPUGeometry, type GPUGeometry} from '../../api/geometry/gpu-geometry';
import type {Resource} from '@luma.gl/core/api';
import {GroupNode, ModelNode, type ScenegraphNode} from '@luma.gl/engine/scenegraph';
import {pbrMaterial, SKIN_MAX_JOINTS} from '@luma.gl/shaders';
import {
  areScenegraphBoundsDefined,
  expandScenegraphBounds,
  makeEmptyScenegraphBounds
} from '../../scenegraph/scenegraph-bounds';
import {GLTFPrimitiveModel} from '../gltf/gltf-primitive-model';
import {resolveGLTFSkinIndex} from '../gltf/gltf-skin';
import {createGLTFMaterial, createGLTFModel} from '../gltf/create-gltf-model';
import type {ScenegraphGPUAnimationModelOptions} from '../../api/animation/scenegraph-gpu-animation-layout';
import {
  type GLTFGPUInstancing,
  getGLTFNodeInstancing,
  groupGLTFInstancesByWinding
} from '../gltf/gltf-instancing';
import {
  type GLTFNodeLightmapExtension,
  type GLTFLightmapInstance,
  getGLTFLightmapInstances,
  resolveGLTFLightmapTransform,
  validateGLTFNodeLightmaps
} from '../gltf/gltf-lightmap';
import type {PrimitiveMaterialVariants} from '@luma.gl/engine/scenegraph';
import {type GLTFMorphTargetState, setGLTFMorphWeights} from '../gltf/morph-targets';
import {type PBRLightingEnvironment} from '../../lighting/pbr-environment';
import {type PBREnvironment} from '../pbr/pbr-environment';
import {resolveTextureCoordinateSet} from '../pbr/texture-transform';
import {
  normalizeGLTFTopology,
  type NormalizedGLTFTopology
} from '../webgl-to-webgpu/convert-webgl-topology';

import {parsePBRMaterial} from './parse-pbr-material';

/** Options that influence how a post-processed glTF is turned into a luma.gl scenegraph. */
export type ParseGLTFOptions = {
  /** Resolved host properties for animation pointers, such as physics motion and drives. */
  properties?: import('@luma.gl/engine/api').InteractivityPropertyAdapter | null;
  /** Borrowed rigid GPU matrices. The renderer selects a body and local transform per draw. */
  publishedTransforms?: Buffer | null;
  /** Compile skinned meshes for a storage palette, including small WebGPU rigs. */
  storageSkinPalettes?: boolean;
  /** Additional model props applied to each generated primitive model. */
  modelOptions?: Partial<ModelProps>;
  /** @internal Resolved atlas layout for ordinary scenegraph playback. */
  scenegraphGPUAnimation?: ScenegraphGPUAnimationModelOptions | null;
  /** Compile transmissive materials to sample opaque scene color supplied by the renderer. */
  transmissionFramebuffer?: boolean;
  /** Enables shader-level PBR debug output. */
  pbrDebug?: boolean;
  /**
   * Optional image-based lighting environment: a loaded `PBREnvironment`, or a
   * `PBRLightingEnvironment` such as the textures of `createPrefilteredEnvironment`.
   */
  imageBasedLightingEnvironment?: PBREnvironment | PBRLightingEnvironment;
  /** Enables punctual light extraction. */
  lights?: boolean;
  /** Enables tangent usage when available. */
  useTangents?: boolean;
  /** When true, parsed semantic light colors are converted into luma.gl's legacy byte-style range. */
  useByteColors?: boolean;
  /** Leave Gaussian primitives for a caller-managed splat renderer instead of creating mesh models. */
  excludeGaussianSplatPrimitives?: boolean;
  /** Resolve supported billboard attachments into an engine controller during scene creation. */
  billboards?: {
    /** Whether to allow legacy y axis. */
    allowLegacyYAxis?: boolean;
  } | null;
  /** Reject documents whose required extensions have no complete runtime implementation. */
  strictExtensions?: boolean;
};

/** Options for parse glTF internal. */
type ParseGLTFInternalOptions = Required<ParseGLTFOptions> & {
  /** Texture cache. */
  textureCache: Map<object, Texture>;
  /** Geometry owner when supplied. */
  geometryOwner?: Resource;
  /** Lifetime owner for imported nodes. */
  nodeOwner?: Resource;
  /** Geometry cache. */
  geometryCache: Map<object, GPUGeometry>;
  /** Generated textures. */
  generatedTextures: Set<Texture>;
  /** Material instances. */
  materialInstances: Map<number, Material[]>;
  /** Whether validate attributes applies. */
  validateAttributes?: boolean;
  /** Whether material resources only applies. */
  materialResourcesOnly?: boolean;
  /** Whether validate lightmap attributes applies. */
  validateLightmapAttributes?: boolean;
};

const defaultOptions: Required<ParseGLTFOptions> = {
  properties: null,
  billboards: null,
  publishedTransforms: null,
  storageSkinPalettes: false,
  modelOptions: {},
  scenegraphGPUAnimation: null,
  pbrDebug: false,
  transmissionFramebuffer: false,
  imageBasedLightingEnvironment: undefined!,
  lights: true,
  useTangents: false,
  useByteColors: true,
  strictExtensions: false,
  excludeGaussianSplatPrimitives: false
};

/**
 * GLTF instantiator for luma.gl
 * Walks the parsed and resolved glTF structure and builds a luma.gl scenegraph
 */
export function parseGLTF(
  device: Device,
  gltf: GLTFPostprocessed,
  options: ParseGLTFOptions = {},
  geometryOwner?: Resource,
  nodeOwner?: Resource
): {
  /** Scene roots generated from `gltf.scenes`. */
  scenes: GroupNode[];
  /** Materials aligned with the source `gltf.materials` array. */
  materials: Material[];
  /** Map from glTF mesh ids to generated mesh group nodes. */
  gltfMeshIdToNodeMap: Map<string, GroupNode>;
  /** Map from glTF node indices to generated scenegraph nodes. */
  gltfNodeIndexToNodeMap: Map<number, GroupNode>;
  /** Map from glTF node ids to generated scenegraph nodes. */
  gltfNodeIdToNodeMap: Map<string, GroupNode>;
  /** Textures generated while parsing source materials, primitives, and variants. */
  generatedTextures: Set<Texture>;
  /** Material instances. */
  materialInstances: Map<number, Material[]>;
} {
  const generatedTextures = new Set<Texture>();
  const materialInstances = new Map<number, Material[]>();
  const combinedOptions: ParseGLTFInternalOptions = {
    ...defaultOptions,
    ...options,
    generatedTextures,
    textureCache: new Map(),
    geometryOwner,
    nodeOwner,
    geometryCache: new Map(),
    materialInstances
  };
  const isCrowdModel = Boolean(combinedOptions.modelOptions?.userData?.['gltfAnimatedCrowd']);
  const materialFactory = new MaterialFactory(device, {modules: [pbrMaterial]});
  const materials = (gltf.materials || []).map((gltfMaterial, materialIndex) =>
    createGLTFMaterial(device, {
      id: getGLTFMaterialId(gltfMaterial, materialIndex),
      parsedPPBRMaterial: parseOwnedPBRMaterial(
        device,
        gltfMaterial as any,
        // Shared material resources must include secondary-UV textures before any primitive is visited.
        // The primitive pass below validates its actual texture-coordinate attributes.
        {TEXCOORD_1: true},
        {
          ...combinedOptions,
          gltf,
          validateAttributes: false,
          materialResourcesOnly: true
        }
      ),
      materialFactory,
      resourceOwner: geometryOwner
    })
  );
  const gltfMaterialIdToMaterialMap = new Map<string, Material>();
  (gltf.materials || []).forEach((gltfMaterial, materialIndex) => {
    gltfMaterialIdToMaterialMap.set(gltfMaterial.id, materials[materialIndex]);
  });

  const gltfMeshIdToNodeMap = new Map<string, GroupNode>();
  gltf.meshes.forEach((gltfMesh, idx) => {
    const newMesh = createNodeForGLTFMesh(device, gltfMesh, gltf, gltfMaterialIdToMaterialMap, {
      ...combinedOptions,
      validateLightmapAttributes: false
    });
    gltfMeshIdToNodeMap.set(gltfMesh.id, newMesh);
  });

  const gltfNodeIndexToNodeMap = new Map<number, GroupNode>();
  const gltfNodeIdToNodeMap = new Map<string, GroupNode>();
  // Step 1/2: Generate a GroupNode for each gltf node. (1:1 mapping).
  // A mesh is claimed once a node attaches its prebuilt group from gltfMeshIdToNodeMap. Instanced
  // and lightmapped nodes take their own copies, so they leave the prebuilt group to a later node.
  const claimedMeshIds = new Set<string>();
  const skinnedPrebuiltMeshes = new Set<string>();
  const parents = new Map<GroupNode, GroupNode>();
  gltf.nodes.forEach((gltfNode, idx) => {
    const newNode = createNodeForGLTFNode(device, gltfNode, combinedOptions);
    gltfNodeIndexToNodeMap.set(idx, newNode);
    gltfNodeIdToNodeMap.set(gltfNode.id, newNode);
  });

  // Step 2/2: Go though each gltf node and attach the children.
  // This guarantees that each gltf node will have exactly one luma GroupNode.
  gltf.nodes.forEach((gltfNode, idx) => {
    gltfNodeIndexToNodeMap.get(idx)!.add(
      (gltfNode.children ?? []).map(({id}) => {
        const child = gltfNodeIdToNodeMap.get(id);
        if (!child) throw new Error(`Cannot find child ${id} of node ${idx}`);
        parents.set(child, gltfNodeIndexToNodeMap.get(idx)!);
        return child;
      })
    );

    // Nodes can have children nodes and one optional child mesh at the same time.
    if (gltfNode.mesh) {
      const sourceMesh = gltfNode.mesh;
      const instancing = getGLTFNodeInstancing(gltf, gltfNode);
      const nodeLightmap = gltfNode.extensions?.['KHR_lightmap'] as
        | GLTFNodeLightmapExtension
        | undefined;
      if (nodeLightmap) validateGLTFNodeLightmaps(nodeLightmap, sourceMesh.primitives.length);
      for (const [primitiveIndex, primitive] of sourceMesh.primitives.entries()) {
        const binding =
          nodeLightmap?.lightmaps.find(lightmap => lightmap.primitive === primitiveIndex) ||
          primitive.material?.extensions?.['KHR_lightmap'];
        if (binding) {
          const coordinateSet = resolveTextureCoordinateSet(binding.lightmapTexture);
          // Validate the effective binding, after complete node overrides have been selected.
          assert(
            (coordinateSet === 0 || coordinateSet === 1) &&
              Boolean(primitive.attributes[`TEXCOORD_${coordinateSet}`])
          );
        }
      }
      const hasMorphTargets = sourceMesh.primitives.some(primitive =>
        Boolean(primitive.targets?.length)
      );
      const meshClaimed = claimedMeshIds.has(sourceMesh.id);
      // WebGPU queues uniform writes before drawing. Crowd rendering also uploads instance
      // transforms for every source node before drawing, on both backends. Give each mesh
      // reference independent draw state while sharing geometry and textures.
      const needsIndependentModel =
        meshClaimed &&
        (device.type === 'webgpu' ||
          isCrowdModel ||
          hasMorphTargets ||
          combinedOptions.scenegraphGPUAnimation ||
          gltfNode.skin !== undefined ||
          skinnedPrebuiltMeshes.has(sourceMesh.id));
      const prebuiltMesh = gltfMeshIdToNodeMap.get(sourceMesh.id);
      const mesh =
        nodeLightmap || instancing || needsIndependentModel
          ? createNodeForGLTFMesh(
              device,
              sourceMesh,
              gltf,
              gltfMaterialIdToMaterialMap,
              combinedOptions,
              instancing || undefined,
              nodeLightmap
            )
          : prebuiltMesh;
      if (!mesh) {
        throw new Error(`Cannot find mesh child ${sourceMesh.id} of node ${idx}`);
      }
      const node = gltfNodeIndexToNodeMap.get(idx)!;
      node.add(mesh);
      node.userData['gltfMesh'] = mesh;
      if (mesh === prebuiltMesh) {
        claimedMeshIds.add(sourceMesh.id);
        if (gltfNode.skin !== undefined) skinnedPrebuiltMeshes.add(sourceMesh.id);
      }
      if (hasMorphTargets) {
        const targetCount =
          sourceMesh.primitives.find(primitive => primitive.targets?.length)?.targets?.length || 0;
        const weights =
          gltfNode.weights || sourceMesh.weights || new Array<number>(targetCount).fill(0);
        node.userData['morphMeshes'] = [mesh];
        if (combinedOptions.scenegraphGPUAnimation || isCrowdModel) {
          node.userData['morphWeights'] = [...weights];
        } else {
          setGLTFMorphWeights(node, weights);
        }
      }
    }
  });

  const scenes = gltf.scenes.map(gltfScene => {
    const children = (gltfScene.nodes || []).map(({id}) => {
      const child = gltfNodeIdToNodeMap.get(id);
      if (!child)
        throw new Error(`Cannot find child ${id} of scene ${gltfScene.name || gltfScene.id}`);
      return child;
    });
    return new GroupNode({
      owner: nodeOwner,
      id: gltfScene.name || gltfScene.id,
      children
    });
  });

  // Parent links are complete only after the entire source hierarchy has been attached.
  for (const [index, source] of gltf.nodes.entries()) {
    const node = gltfNodeIndexToNodeMap.get(index)!;
    const mesh = node.userData['gltfMesh'];
    if (!(mesh instanceof GroupNode)) continue;
    const nodePath = getNodePath(node, parents);
    const skin =
      source.skin === undefined ? undefined : gltf.skins?.[resolveGLTFSkinIndex(gltf, source.skin)];
    let skeletonPath: GroupNode[] | undefined;
    // glTF uses the skeleton root to classify skinned triangles. The mesh node’s
    // transform is canceled by skinning, and inverse bind matrices only affect deformation.
    if (skin?.joints.length) {
      if (skin.skeleton !== undefined) {
        const skeleton = gltfNodeIndexToNodeMap.get(skin.skeleton);
        if (skeleton) skeletonPath = getNodePath(skeleton, parents);
      } else {
        // The longest shared root-to-joint prefix ends at the joints’ lowest common ancestor.
        for (const jointIndex of skin.joints) {
          const joint = gltfNodeIndexToNodeMap.get(jointIndex);
          if (!joint) continue;
          const path = getNodePath(joint, parents);
          if (!skeletonPath) skeletonPath = path;
          else {
            let length = 0;
            while (length < skeletonPath.length && skeletonPath[length] === path[length]) length++;
            skeletonPath.length = length;
          }
        }
      }
    }
    bindWinding(mesh, nodePath, skeletonPath, nodePath.length);
  }

  return {
    scenes,
    materials,
    gltfMeshIdToNodeMap,
    gltfNodeIdToNodeMap,
    gltfNodeIndexToNodeMap,
    generatedTextures,
    materialInstances
  };
}

/** Collects the live local transforms in root-to-leaf order. */
function getNodePath(node: GroupNode, parents: ReadonlyMap<GroupNode, GroupNode>): GroupNode[] {
  const path = [node];
  let parent = parents.get(node);
  while (parent) {
    path.push(parent);
    parent = parents.get(parent);
  }
  return path.reverse();
}

/** Attach winding state to triangle drawables, including nested lightmap placements. */
function bindWinding(
  node: ScenegraphNode,
  ancestors: readonly ScenegraphNode[],
  skeletonPath: readonly ScenegraphNode[] | undefined,
  meshPathLength: number
): void {
  const path = [...ancestors, node];
  if (node instanceof GroupNode) {
    for (const child of node.children) bindWinding(child, path, skeletonPath, meshPathLength);
  } else if (
    node instanceof ModelNode &&
    node.model instanceof GLTFPrimitiveModel &&
    node.model.topology.startsWith('triangle')
  ) {
    if (node.model.windingPath) {
      // The renderer supplies the current model matrix when multiple nodes share one model.
      node.model.sharedWinding = true;
    } else {
      node.model.skeletonWinding = Boolean(node.model.usesSkin && skeletonPath);
      // The skeleton replaces the authored mesh-node prefix. Draw-local transforms such
      // as the nested lightmap atlas placement still apply to the skinned primitive.
      node.model.windingPath =
        node.model.usesSkin && skeletonPath
          ? [...skeletonPath, ...path.slice(meshPathLength)]
          : path;
    }
    node.model.instanceMirrored = Boolean(
      node.instanceMatrices?.length && new Matrix4(node.instanceMatrices[0]).determinant() < 0
    );
  }
}

/** Records every uploaded source texture without taking ownership of borrowed IBL textures. */
function parseOwnedPBRMaterial(
  device: Device,
  material: Parameters<typeof parsePBRMaterial>[1],
  attributes: Record<string, any>,
  options: ParseGLTFInternalOptions & {
    /** Postprocessed glTF asset used as the source. */
    gltf: GLTFPostprocessed;
    /** Whether validate attributes applies. */
    validateAttributes?: boolean;
  }
): ReturnType<typeof parsePBRMaterial> {
  const parsedMaterial = parsePBRMaterial(device, material, attributes, {
    ...options,
    textureOwner: options.geometryOwner
  });
  for (const texture of parsedMaterial.generatedTextures) {
    options.generatedTextures.add(texture);
  }
  return parsedMaterial;
}

/** Creates a `GroupNode` for one glTF node transform. */
function createNodeForGLTFNode(
  device: Device,
  gltfNode: GLTFNodePostprocessed,
  options: ParseGLTFInternalOptions
): GroupNode {
  return new GroupNode({
    owner: options.nodeOwner,
    id: gltfNode.name || gltfNode.id,
    children: [],
    matrix: gltfNode.matrix,
    display: gltfNode.extensions?.['KHR_node_visibility']?.visible !== false,
    selectable: gltfNode.extensions?.['KHR_node_selectability']?.selectable !== false,
    hoverable: gltfNode.extensions?.['KHR_node_hoverability']?.hoverable !== false,
    position: gltfNode.translation,
    rotation: gltfNode.rotation,
    scale: gltfNode.scale
  });
}

/** Creates a mesh group node containing one model node per glTF primitive. */
function createNodeForGLTFMesh(
  device: Device,
  gltfMesh: GLTFMeshPostprocessed,
  gltf: GLTFPostprocessed,
  gltfMaterialIdToMaterialMap: Map<string, Material>,
  options: ParseGLTFInternalOptions,
  instancing?: GLTFGPUInstancing,
  nodeLightmap?: GLTFNodeLightmapExtension,
  lightmapInstance?: GLTFLightmapInstance
): GroupNode {
  const gltfPrimitives = gltfMesh.primitives || [];
  const lightmapInstances = instancing && getGLTFLightmapInstances(instancing);
  if (lightmapInstances) {
    // Atlas batches currently use individual draws to preserve arbitrary I * B transforms on both backends.
    assert(
      Boolean(nodeLightmap?.lightmaps.length) ||
        gltfPrimitives.some(primitive => primitive.material?.extensions?.['KHR_lightmap'])
    );
    return new GroupNode({
      owner: options.nodeOwner,
      id: gltfMesh.name || gltfMesh.id,
      children: lightmapInstances.map(
        (instance, instanceIndex) =>
          new GroupNode({
            owner: options.nodeOwner,
            matrix: instancing.matrices[instanceIndex],
            children: [
              createNodeForGLTFMesh(
                device,
                gltfMesh,
                gltf,
                gltfMaterialIdToMaterialMap,
                options,
                undefined,
                nodeLightmap,
                instance
              )
            ]
          })
      )
    });
  }
  // Cache each partition once, even when several primitives use the same instance rows.
  let opaqueBatches: GLTFGPUInstancing[] | undefined;
  let orderedBatches: GLTFGPUInstancing[] | undefined;
  const getBatches = (primitive: (typeof gltfPrimitives)[number]) => {
    if (!instancing || (primitive.mode ?? 4) < 4) return [instancing];
    if (
      options.modelOptions?.parameters?.blend ||
      primitive.material?.alphaMode === 'BLEND' ||
      primitive.material?.extensions?.['KHR_materials_transmission'] ||
      primitive.extensions?.['KHR_materials_variants']
    ) {
      orderedBatches ??= groupGLTFInstancesByWinding(instancing, true);
      return orderedBatches;
    }
    opaqueBatches ??= groupGLTFInstancesByWinding(instancing, false);
    return opaqueBatches;
  };
  const primitives = gltfPrimitives.flatMap((gltfPrimitive, primitiveIndex) => {
    if (
      options.excludeGaussianSplatPrimitives &&
      gltfPrimitive.extensions?.KHR_gaussian_splatting
    ) {
      return [];
    }
    const nodes = getBatches(gltfPrimitive).map(batch =>
      createNodeForGLTFPrimitive({
        device,
        gltfPrimitive,
        primitiveIndex,
        gltfMesh,
        gltf,
        gltfMaterialIdToMaterialMap,
        options,
        instancing: batch,
        nodeLightmap,
        lightmapInstance
      })
    );
    if (nodes.length > 1) {
      // Give the split draws the source primitive’s sort depth. The renderer’s stable
      // sort then keeps consecutive blended runs together in authored order.
      const bounds = makeEmptyScenegraphBounds();
      const identity = new Matrix4();
      for (const node of nodes) {
        const batchBounds = node.getBounds();
        if (batchBounds) expandScenegraphBounds(bounds, batchBounds, identity);
      }
      if (areScenegraphBoundsDefined(bounds)) {
        for (const node of nodes) {
          if (node.model instanceof GLTFPrimitiveModel) node.model.windingBatchBounds = bounds;
        }
      }
    }
    return nodes;
  });
  const mesh = new GroupNode({
    owner: options.nodeOwner,
    id: gltfMesh.name || gltfMesh.id,
    children: primitives
  });

  return mesh;
}

/** Input options for creating one renderable glTF primitive model node. */
type CreateNodeForGLTFPrimitiveOptions = {
  /** Device. */
  device: Device;
  /** GlTF primitive. */
  gltfPrimitive: any;
  /** Index of the primitive. */
  primitiveIndex: number;
  /** GlTF mesh. */
  gltfMesh: GLTFMeshPostprocessed;
  /** Postprocessed glTF asset used as the source. */
  gltf: GLTFPostprocessed;
  /** GlTF material ID to material map. */
  gltfMaterialIdToMaterialMap: Map<string, Material>;
  /** Options. */
  options: ParseGLTFInternalOptions;
  /** Instancing when supplied. */
  instancing?: GLTFGPUInstancing;
  /** Node lightmap when supplied. */
  nodeLightmap?: GLTFNodeLightmapExtension;
  /** Lightmap instance when supplied. */
  lightmapInstance?: GLTFLightmapInstance;
};

/** Creates a renderable model node for one glTF primitive. */
function createNodeForGLTFPrimitive({
  device,
  gltfPrimitive,
  primitiveIndex,
  gltfMesh,
  gltf,
  gltfMaterialIdToMaterialMap,
  options,
  instancing,
  nodeLightmap,
  lightmapInstance
}: CreateNodeForGLTFPrimitiveOptions): ModelNode {
  const id = gltfPrimitive.name || `${gltfMesh.name || gltfMesh.id}-primitive-${primitiveIndex}`;
  const sourceVertexCount = getVertexCount(gltfPrimitive.attributes);
  const normalizedTopology = normalizeGLTFTopology(
    gltfPrimitive.mode ?? 4,
    gltfPrimitive.indices?.value,
    sourceVertexCount
  );

  const geometry = createGeometry(id, gltfPrimitive, normalizedTopology);
  const vertexCount = geometry.vertexCount;
  const morphTargetState = createGLTFMorphTargetState(gltfPrimitive, gltf, geometry);

  const lightmapOverride = nodeLightmap?.lightmaps.find(
    binding => binding.primitive === primitiveIndex
  );
  const sourceMaterial = lightmapOverride
    ? {
        ...gltfPrimitive.material,
        extensions: {...gltfPrimitive.material?.extensions, KHR_lightmap: lightmapOverride}
      }
    : gltfPrimitive.material;
  const parsedPPBRMaterial = parseOwnedPBRMaterial(device, sourceMaterial, geometry.attributes, {
    ...options,
    gltf
  });

  if (lightmapInstance && sourceMaterial?.extensions?.KHR_lightmap) {
    const binding = resolveGLTFLightmapTransform(
      sourceMaterial.extensions.KHR_lightmap,
      lightmapInstance
    );
    parsedPPBRMaterial.uniforms.lightmapUVTransform = binding.transform;
    parsedPPBRMaterial.uniforms.lightmapIntensity = binding.intensity;
  }

  const sourceVariantMappings: {
    /** Material. */
    material: number | GLTFPostprocessed['materials'][number];
    /** Variants when supplied. */
    variants?: number[];
  }[] = gltfPrimitive.extensions?.['KHR_materials_variants']?.mappings || [];
  const variantMaterials = sourceVariantMappings.map(mapping =>
    typeof mapping.material === 'number' ? gltf.materials[mapping.material] : mapping.material
  );
  if (
    options.transmissionFramebuffer &&
    variantMaterials.some(material => material?.extensions?.KHR_materials_transmission)
  ) {
    // Compile framebuffer support once; the active material controls whether the renderer captures it.
    parsedPPBRMaterial.defines['USE_MATERIAL_EXTENSIONS'] = true;
    parsedPPBRMaterial.defines['USE_TRANSMISSION_FRAMEBUFFER'] = true;
  }

  const defaultAlphaMode = sourceMaterial?.alphaMode ?? 'OPAQUE';
  if (variantMaterials.some(material => (material?.alphaMode ?? 'OPAQUE') !== defaultAlphaMode)) {
    // Keep fixed-mode shaders specialized. Mixed modes follow the selected material's uniforms.
    delete parsedPPBRMaterial.defines['ALPHA_OPAQUE'];
    if (variantMaterials.some(material => material?.alphaMode === 'MASK')) {
      parsedPPBRMaterial.defines['ALPHA_CUTOFF'] = true;
    }
    parsedPPBRMaterial.defines['ALPHA_VARIANTS'] = true;
  }

  // Morph targets can update the model's vertex storage. Only immutable geometry is shared.
  let gpuGeometry: GPUGeometry | undefined;
  if (options.geometryOwner && !morphTargetState && options.modelOptions?.geometry === undefined) {
    gpuGeometry = options.geometryCache.get(gltfPrimitive);
    if (!gpuGeometry) {
      gpuGeometry = makeGPUGeometry(device, geometry, {owner: options.geometryOwner});
      options.geometryCache.set(gltfPrimitive, gpuGeometry);
    }
  }

  const modelNode = createGLTFModel(device, {
    id,
    geometry,
    gpuGeometry,
    resourceOwner: options.geometryOwner,
    nodeOwner: options.nodeOwner,
    material:
      !sourceMaterial?.extensions?.KHR_lightmap && gltfPrimitive.material
        ? gltfMaterialIdToMaterialMap.get(gltfPrimitive.material.id) || null
        : null,
    parsedPPBRMaterial,
    modelOptions: options.modelOptions,
    scenegraphGPUAnimation: options.scenegraphGPUAnimation ?? undefined,
    publishedTransforms: options.publishedTransforms ?? undefined,
    vertexCount,
    bounds: [gltfPrimitive.attributes.POSITION.min, gltfPrimitive.attributes.POSITION.max],
    instanceMatrices: instancing?.matrices,
    usesLargeSkinPalette:
      (options.storageSkinPalettes && device.type === 'webgpu') ||
      usesLargeSkinPalette(gltfPrimitive.attributes.JOINTS_0, gltfPrimitive.attributes.JOINTS_1),
    morphTargets: morphTargetState?.targets
  });

  if (parsedPPBRMaterial.defines['USE_TRANSMISSION_FRAMEBUFFER']) {
    modelNode.userData['gltfTransmissionFramebuffer'] = true;
  }

  if (gltfPrimitive.material && modelNode.model.material) {
    const sourceIndex = gltf.materials.findIndex(
      material => material.id === gltfPrimitive.material.id
    );
    registerMaterialInstance(options.materialInstances, sourceIndex, modelNode.model.material);
  }

  if (instancing) {
    modelNode.userData['gltfInstancing'] = instancing;
  }

  if (sourceVariantMappings.length) {
    const mappings = new Map<
      number,
      {
        /** Material. */
        material: Material;
        /** Parameters. */
        parameters: PrimitiveMaterialVariants['defaultParameters'];
      }
    >();
    for (const [mappingIndex, mapping] of sourceVariantMappings.entries()) {
      const mappedSourceMaterial = variantMaterials[mappingIndex];
      const sourceMaterial = lightmapOverride
        ? {
            ...mappedSourceMaterial,
            extensions: {...mappedSourceMaterial?.extensions, KHR_lightmap: lightmapOverride}
          }
        : mappedSourceMaterial;
      let material = sourceMaterial && gltfMaterialIdToMaterialMap.get(sourceMaterial.id);
      if (!material) {
        continue;
      }
      const variantMaterial = parseOwnedPBRMaterial(
        device,
        sourceMaterial as any,
        geometry.attributes,
        {...options, gltf}
      );
      if (sourceMaterial.extensions?.KHR_lightmap) {
        if (lightmapInstance) {
          const binding = resolveGLTFLightmapTransform(
            sourceMaterial.extensions.KHR_lightmap,
            lightmapInstance
          );
          variantMaterial.uniforms.lightmapUVTransform = binding.transform;
          variantMaterial.uniforms.lightmapIntensity = binding.intensity;
        }
        material = createGLTFMaterial(device, {
          parsedPPBRMaterial: variantMaterial,
          resourceOwner: options.geometryOwner
        });
      }
      registerMaterialInstance(
        options.materialInstances,
        gltf.materials.indexOf(mappedSourceMaterial),
        material
      );
      for (const variantIndex of mapping.variants || []) {
        mappings.set(variantIndex, {
          material,
          parameters: {
            ...modelNode.model.parameters,
            blend: options.modelOptions?.parameters?.blend ?? false,
            ...variantMaterial.parameters,
            depthWriteEnabled: sourceMaterial.alphaMode !== 'BLEND',
            cullMode: sourceMaterial.doubleSided ? 'none' : 'back'
          }
        });
      }
    }
    modelNode.userData['gltfMaterialVariants'] = {
      defaultMaterial: modelNode.model.material,
      defaultParameters: {...modelNode.model.parameters},
      mappings
    } satisfies PrimitiveMaterialVariants;
  }

  if (morphTargetState) {
    modelNode.userData['morphTargets'] = morphTargetState;
  }

  // TODO this holds on to all the CPU side texture and attribute data
  // modelNode.material =  gltfPrimitive.material;

  return modelNode;
}

/** Selects a GPU palette only when this primitive can index past the uniform palette. */
function usesLargeSkinPalette(
  ...jointSets: (
    | {
        /** Maximum component values in accessor order. */
        max?: readonly number[];
        /** Value associated with this entry. */
        value?: ArrayLike<number>;
      }
    | undefined
  )[]
): boolean {
  for (const joints of jointSets) {
    if (!joints) {
      continue;
    }
    if (joints.max?.some(jointIndex => jointIndex >= SKIN_MAX_JOINTS)) {
      return true;
    }
    for (let jointIndex = 0; jointIndex < (joints.value?.length || 0); jointIndex++) {
      if (joints.value![jointIndex] >= SKIN_MAX_JOINTS) {
        return true;
      }
    }
  }
  return false;
}

/** Creates glTF morph target state. */
function createGLTFMorphTargetState(
  gltfPrimitive: any,
  gltf: GLTFPostprocessed,
  geometry: Geometry
): GLTFMorphTargetState | undefined {
  if (!gltfPrimitive.targets?.length) {
    return undefined;
  }

  const baseAttributes: MorphTargetAttributes = {};
  for (const attributeName of ['POSITION', 'NORMAL', 'TANGENT'] as const) {
    const values = geometry.attributes[attributeName]?.value;
    if (values instanceof Float32Array) {
      baseAttributes[attributeName] = new Float32Array(values);
    }
  }

  const targets = gltfPrimitive.targets.map(
    (
      target: Record<
        string,
        | number
        | {
            /** Value associated with this entry. */
            value?: Float32Array;
          }
      >
    ) => {
      const attributes: MorphTargetAttributes = {};
      for (const attributeName of ['POSITION', 'NORMAL', 'TANGENT'] as const) {
        const accessorReference = target[attributeName];
        const accessor =
          typeof accessorReference === 'number'
            ? gltf.accessors[accessorReference]
            : accessorReference;
        if (accessor?.value && ArrayBuffer.isView(accessor.value)) {
          attributes[attributeName] = decodeMorphTargetAttribute(accessor as GeometryAttribute);
        }
      }
      return attributes;
    }
  );

  return {geometry, baseAttributes, targets};
}

/** Computes the vertex count for a primitive without indices. */
function getVertexCount(attributes: any) {
  let vertexCount = Infinity;
  for (const attribute of Object.values(attributes)) {
    if (attribute) {
      const {value, size, components} = attribute as any;
      const attributeSize = size ?? components;
      if (value?.length !== undefined && attributeSize >= 1) {
        vertexCount = Math.min(vertexCount, value.length / attributeSize);
      }
    }
  }
  if (!Number.isFinite(vertexCount)) {
    throw new Error('Could not determine vertex count from attributes');
  }
  return vertexCount;
}

/** Converts glTF primitive attributes and indices into a luma.gl `Geometry`. */
function createGeometry(
  id: string,
  gltfPrimitive: any,
  normalizedTopology: NormalizedGLTFTopology
): Geometry {
  const attributes: Record<string, GeometryAttribute> = {};
  for (const [attributeName, attribute] of Object.entries(gltfPrimitive.attributes)) {
    const {components, size, value, normalized} = attribute as GeometryAttribute & {
      /** Components when supplied. */
      components?: number;
    };

    const isMorphAttribute =
      attributeName === 'POSITION' || attributeName === 'NORMAL' || attributeName === 'TANGENT';
    const shouldDecode = Boolean(gltfPrimitive.targets?.length && isMorphAttribute);
    attributes[attributeName] = {
      size: size ?? components,
      value: shouldDecode
        ? decodeMorphTargetAttribute({value, normalized} as GeometryAttribute)
        : value,
      normalized: shouldDecode ? false : normalized
    };
  }

  return new Geometry({
    id,
    topology: normalizedTopology.topology,
    indices: normalizedTopology.indices ?? gltfPrimitive.indices?.value,
    attributes
  });
}

/** Returns glTF material ID. */
function getGLTFMaterialId(gltfMaterial: GLTFMaterialPostprocessed, materialIndex: number): string {
  return gltfMaterial.name || gltfMaterial.id || `material-${materialIndex}`;
}

/** Registers material instance. */
function registerMaterialInstance(
  instances: Map<number, Material[]>,
  sourceIndex: number,
  material: Material
): void {
  if (sourceIndex < 0) return;
  const materials = instances.get(sourceIndex) || [];
  if (!materials.includes(material)) materials.push(material);
  instances.set(sourceIndex, materials);
}
