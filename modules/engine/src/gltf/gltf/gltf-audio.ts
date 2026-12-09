// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  type AudioControllerOptions,
  type AudioDefinition,
  type AudioNodeBinding,
  type AudioEnvironmentDefinition
} from '@luma.gl/engine/scenegraph';
import type {GLTFScenegraphs} from './create-scenegraph-from-gltf';

/** Data describing graph source properties. */
type GraphSourceProperties = {
  /** When when supplied. */
  when?: number;
  /** Duration when supplied. */
  duration?: number;
  /** Offset when supplied. */
  offset?: number;
  /** Loop start when supplied. */
  loopStart?: number;
  /** Loop end when supplied. */
  loopEnd?: number;
  /** Channel interpretation when supplied. */
  channelInterpretation?: ChannelInterpretation;
  /** Oscillator when supplied. */
  oscillator?: {
    /** Discriminator for the kind of entry. */
    type: OscillatorType;
    /** Frequency when supplied. */
    frequency?: number;
    /** Detune when supplied. */
    detune?: number;
    /** Pulse width when supplied. */
    pulseWidth?: number;
    /** Periodic wave when supplied. */
    periodicWave?: {
      /** Real. */
      real: number[];
      /** Imag. */
      imag: number[];
    };
  };
};

/** Draft KHR_audio_emitter definitions. */
export type GLTFAudioExtension = {
  /** Audio. */
  audio: {
    /** URI when supplied. */
    uri?: string;
    /** Buffer view containing the referenced bytes. */
    bufferView?: number;
    /** Media type of the encoded payload. */
    mimeType?: string;
  }[];
  /** Sources. */
  sources: {
    /** Audio when supplied. */
    audio?: number;
    /** Gain when supplied. */
    gain?: number;
    /** Whether playback repeats at the end. */
    loop?: boolean;
    /** Whether playback starts automatically. */
    autoPlay?: boolean;
    /** Whether playback starts automatically. */
    autoplay?: boolean;
    /** Playback rate when supplied. */
    playbackRate?: number;
    /** Extension payloads keyed by glTF extension name. */
    extensions?: {
      /** Khr audio graph when supplied. */
      KHR_audio_graph?: GraphSourceProperties;
    };
  }[];
  /** Emitters. */
  emitters: {
    /** Optional author-provided name. */
    name?: string;
    /** Discriminator for the kind of entry. */
    type: 'global' | 'positional';
    /** Gain when supplied. */
    gain?: number;
    /** Sources when supplied. */
    sources?: number[];
    /** Extension payloads keyed by glTF extension name. */
    extensions?: {
      /** Khr audio environment when supplied. */
      KHR_audio_environment?: {
        /** Direct level when supplied. */
        directLevel?: number;
        /** Reverb level when supplied. */
        reverbLevel?: number;
        /** Environment when supplied. */
        environment?: number;
      };
    };
    /** Positional when supplied. */
    positional?: {
      /** Shape type when supplied. */
      shapeType?: 'omnidirectional' | 'cone';
      /** Cone inner angle when supplied. */
      coneInnerAngle?: number;
      /** Cone outer angle when supplied. */
      coneOuterAngle?: number;
      /** Cone outer gain when supplied. */
      coneOuterGain?: number;
      /** Distance model when supplied. */
      distanceModel?: DistanceModelType;
      /** Max distance when supplied. */
      maxDistance?: number;
      /** Ref distance when supplied. */
      refDistance?: number;
      /** Rolloff factor when supplied. */
      rolloffFactor?: number;
      /** Extension payloads keyed by glTF extension name. */
      extensions?: {
        /** Khr audio environment when supplied. */
        KHR_audio_environment?: {
          /** Air absorption when supplied. */
          airAbsorption?: {
            /** Whether this behavior is enabled. */
            enabled?: boolean;
            /** Cutoff at max distance when supplied. */
            cutoffAtMaxDistance?: number;
          };
        };
      };
    };
  }[];
};

/** Options for parse glTF audio. */
export type ParseGLTFAudioProps = {
  /** Runtime scenegraph created from the imported asset. */
  scenegraphs: GLTFScenegraphs;
  /** Borrowed context; the application resumes and closes it. No context is created implicitly. */
  audioContext: BaseAudioContext;
  /** Absolute URL of the glTF document, used to resolve external audio. */
  baseUrl: string;
  /** Index of the scene. */
  sceneIndex?: number;
  /** Authored camera node used for environment listener selection. */
  activeCameraNodeIndex?: number;
  /** Use the application viewer pose while retaining authored listener audio properties. */
  listenerPose?: 'authored' | 'viewer';
  /** Fetch when supplied. */
  fetch?: typeof fetch;
};

/** Convert glTF extension records into the engine audio controller's resolved inputs. */
export function parseGLTFAudio(options: ParseGLTFAudioProps): AudioControllerOptions {
  const {scenegraphs, sceneIndex = 0, activeCameraNodeIndex, ...controllerOptions} = options;
  const {gltf, gltfNodeIndexToNodeMap} = scenegraphs;
  const extension = gltf.extensions?.['KHR_audio_emitter'] as GLTFAudioExtension | undefined;
  const definition: AudioDefinition = {
    audio: (extension?.audio || []).map(audio => ({
      uri: audio.uri,
      mimeType: audio.mimeType,
      ...(audio.bufferView !== undefined ? {data: gltf.bufferViews[audio.bufferView].data} : {})
    })),
    sources: (extension?.sources || []).map(({extensions, autoplay, ...source}) => ({
      ...source,
      autoPlay: source.autoPlay ?? autoplay,
      graph: extensions?.KHR_audio_graph
    })),
    emitters: (extension?.emitters || []).map(({extensions, positional, ...emitter}) => ({
      ...emitter,
      environment: extensions?.KHR_audio_environment,
      positional: positional
        ? {
            shapeType: positional.shapeType,
            coneInnerAngle: positional.coneInnerAngle,
            coneOuterAngle: positional.coneOuterAngle,
            coneOuterGain: positional.coneOuterGain,
            distanceModel: positional.distanceModel,
            maxDistance: positional.maxDistance,
            refDistance: positional.refDistance,
            rolloffFactor: positional.rolloffFactor,
            airAbsorption: positional.extensions?.KHR_audio_environment?.airAbsorption
          }
        : undefined
    }))
  };
  const nodes: AudioNodeBinding[] = [];
  gltf.nodes.forEach((source, index) => {
    const node = gltfNodeIndexToNodeMap.get(index);
    if (!node) return;
    const attachment = source.extensions?.['KHR_audio_emitter'];
    const environment = source.extensions?.['KHR_audio_environment'];
    nodes.push({
      node,
      emitterIndices:
        attachment?.emitters ?? (attachment?.emitter === undefined ? [] : [attachment.emitter]),
      listener: environment?.listener,
      zone: environment as AudioNodeBinding['zone']
    });
  });
  const scene = gltf.scenes[sceneIndex];
  return {
    ...controllerOptions,
    scene: scenegraphs.scenes[sceneIndex],
    definition,
    nodes,
    graphs: gltf.extensions?.['KHR_audio_graph']?.['graphs'],
    emitterIndices: scene?.extensions?.['KHR_audio_emitter']?.emitters,
    environment: gltf.extensions?.['KHR_audio_environment'] as
      | AudioEnvironmentDefinition
      | undefined,
    activeListener: scene?.extensions?.['KHR_audio_environment']?.activeListener,
    defaultEnvironment: scene?.extensions?.['KHR_audio_environment']?.environment,
    activeCameraNode:
      activeCameraNodeIndex === undefined
        ? undefined
        : gltfNodeIndexToNodeMap.get(activeCameraNodeIndex)
  };
}
