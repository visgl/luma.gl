// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {assert} from '@luma.gl/core/api';
import {Matrix4, Vector3} from '@math.gl/core/matrix';
import type {GroupNode} from '../group-node';
import {AudioGraph, type AudioGraphDefinition} from '../../api/audio/audio-graph';
import {
  AudioReverbBus,
  createParametricAudioResponse,
  type AudioParametricReverb,
  selectAudioEnvironmentZone,
  type AudioEnvironmentZone
} from '../../api/audio/audio-environment';

/** Data describing audio source properties. */
export type AudioSourceProperties = {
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

/** Source-independent audio assets, scheduled sources, and spatial emitters. */
export type AudioDefinition = {
  /** Embedded bytes are borrowed; only selected clips are copied before decode can detach them. */
  audio: {
    /** URI when supplied. */
    uri?: string;
    /** Data when supplied. */
    data?: ArrayBuffer | ArrayBufferView;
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
    /** Playback rate when supplied. */
    playbackRate?: number;
    /** Graph when supplied. */
    graph?: AudioSourceProperties;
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
    /** Environment when supplied. */
    environment?: {
      /** Direct level when supplied. */
      directLevel?: number;
      /** Reverb level when supplied. */
      reverbLevel?: number;
      /** Environment when supplied. */
      environment?: number;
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
      /** Air absorption when supplied. */
      airAbsorption?: {
        /** Whether this behavior is enabled. */
        enabled?: boolean;
        /** Cutoff at max distance when supplied. */
        cutoffAtMaxDistance?: number;
      };
    };
  }[];
};

/** Options for audio controller. */
export type AudioControllerOptions = {
  /** Scene. */
  scene: GroupNode;
  /** Definition. */
  definition: AudioDefinition;
  /** Graphs when supplied. */
  graphs?: readonly AudioGraphDefinition[];
  /** Nodes when supplied. */
  nodes?: readonly AudioNodeBinding[];
  /** Indices of the referenced emitter entries. */
  emitterIndices?: readonly number[];
  /** Environment when supplied. */
  environment?: AudioEnvironmentDefinition;
  /** Active listener when supplied. */
  activeListener?: number;
  /** Default environment when supplied. */
  defaultEnvironment?: number;
  /** Borrowed context; the application resumes and closes it. No context is created implicitly. */
  audioContext: BaseAudioContext;
  /** Absolute base URL, used to resolve external audio. */
  baseUrl: string;
  /** Authored camera node used for environment listener selection. */
  activeCameraNode?: GroupNode;
  /** Use the application viewer pose while retaining authored listener audio properties. */
  listenerPose?: 'authored' | 'viewer';
  /** Fetch when supplied. */
  fetch?: typeof fetch;
};

/** Data describing audio node binding. */
export type AudioNodeBinding = {
  /** Node. */
  node: GroupNode;
  /** Indices of the referenced emitter entries. */
  emitterIndices?: readonly number[];
  /** Listener when supplied. */
  listener?: number;
  /** Zone when supplied. */
  zone?: Omit<AudioEnvironmentZone, 'worldMatrix'>;
};
/** Data describing audio environment definition. */
export type AudioEnvironmentDefinition = {
  /** Listeners when supplied. */
  listeners?: {
    /** Gain when supplied. */
    gain?: number;
    /** Spatialization model when supplied. */
    spatializationModel?: string;
  }[];
  /** Environments when supplied. */
  environments?: {
    /** Reverb when supplied. */
    reverb?: AudioParametricReverb & {
      /** Discriminator for the kind of entry. */
      type?: string;
      /** Audio when supplied. */
      audio?: number;
      /** Mix when supplied. */
      mix?: number;
      /** Whether normalize applies. */
      normalize?: boolean;
    };
  }[];
};

/** Data describing emitter binding. */
type EmitterBinding = {
  /** Index of this entry in its containing collection. */
  index: number;
  /** Definition. */
  definition: AudioDefinition['emitters'][number];
  /** Node when supplied. */
  node?: GroupNode;
  /** Gain. */
  gain: GainNode;
  /** Panner when supplied. */
  panner?: PannerNode;
  /** Air filter when supplied. */
  airFilter?: BiquadFilterNode;
};

/** Scene-bound Web Audio playback, independent of the asset format and GPU backend. */
export class AudioController {
  /** Gain. */
  readonly gain: GainNode;
  /** Definition. */
  readonly definition: AudioDefinition;
  /** Options. */
  private readonly options: AudioControllerOptions;
  /** Scene. */
  private readonly scene: GroupNode;
  /** Node bindings. */
  private readonly nodeBindings = new Map<GroupNode, AudioNodeBinding>();
  /** Listener gain. */
  private readonly listenerGain: GainNode;
  /** Emitters. */
  private readonly emitters: EmitterBinding[] = [];
  /** Graphs. */
  private readonly graphs = new Map<number, AudioGraph>();
  /** Reverb buses. */
  private readonly reverbBuses = new Map<number, AudioReverbBus>();
  /** Direct gains. */
  private readonly directGains: GainNode[] = [];
  /** Environment sends. */
  private readonly environmentSends: {
    /** Gain. */
    gain: GainNode;
    /** Environment. */
    environment: number;
    /** Forced when supplied. */
    forced?: number;
    /** Level. */
    level: number;
  }[] = [];
  /** Graph sources. */
  private readonly graphSources = new Set<number>();
  /** Graph emitters. */
  private readonly graphEmitters = new Set<number>();
  /** Playing. */
  private readonly playing = new Map<AudioScheduledSourceNode, GainNode>();
  /** Buffers. */
  private buffers = new Map<number, AudioBuffer>();
  /** Initialization when supplied. */
  private initialization?: Promise<void>;
  /** Abort controller. */
  private readonly abortController = new AbortController();
  /** Destroyed. */
  private destroyed = false;
  /** Playback generation. */
  private playbackGeneration = 0;
  /** Audio clock start when supplied. */
  private audioClockStart?: number;

  /** Creates an audio controller with the supplied inputs. */
  constructor(options: AudioControllerOptions) {
    this.options = options;
    const {audioContext} = options;
    this.scene = options.scene;
    this.definition = options.definition;
    const graphDefinitions = options.graphs;
    this.gain = audioContext.createGain();
    this.listenerGain = audioContext.createGain();
    this.gain.connect(this.listenerGain);
    this.listenerGain.connect(audioContext.destination);
    const activeNodes = new Set<GroupNode>();
    this.scene.preorderTraversal(node => activeNodes.add(node as GroupNode));
    const activeEmitters = new Set<number>(options.emitterIndices);
    for (const binding of options.nodes || []) {
      if (!activeNodes.has(binding.node)) continue;
      for (const emitter of binding.emitterIndices || []) activeEmitters.add(emitter);
    }
    const activeGraphs = new Map<number, AudioGraphDefinition>();
    graphDefinitions?.forEach((graph, index) => {
      if (!graph.outputs?.some(output => activeEmitters.has(output.emitter))) return;
      activeGraphs.set(index, graph);
      for (const input of graph.inputs || []) this.graphSources.add(input.source);
      for (const output of graph.outputs || []) this.graphEmitters.add(output.emitter);
    });
    try {
      for (const binding of options.nodes || []) {
        if (!activeNodes.has(binding.node)) continue;
        this.nodeBindings.set(binding.node, binding);
        for (const emitterIndex of binding.emitterIndices || [])
          this.addEmitter(emitterIndex, binding.node);
      }
      for (const emitterIndex of options.emitterIndices || []) this.addEmitter(emitterIndex);
      for (const [graphIndex, definition] of activeGraphs) {
        this.graphs.set(
          graphIndex,
          new AudioGraph(definition, audioContext, this.gain, index =>
            this.emitters
              .filter(emitter => emitter.index === index)
              .map(emitter => emitter.panner || emitter.gain)
          )
        );
      }
    } catch (error) {
      this.destroy();
      throw error;
    }
  }

  /** Fetch and decode once. Safe to call repeatedly; does not start playback. */
  initialize(): Promise<void> {
    if (this.destroyed) return Promise.reject(new Error('Audio controller destroyed'));
    this.initialization ||= this.loadBuffers().catch(error => {
      this.initialization = undefined;
      throw error;
    });
    return this.initialization;
  }

  /** Restart sources. Resume the application's AudioContext from a user gesture first. */
  async play(
    options: {
      /** Whether autoplay only applies. */
      autoplayOnly?: boolean;
      /** Indices of the referenced source entries. */
      sourceIndices?: readonly number[];
      /** Whether restart applies. */
      restart?: boolean;
    } = {}
  ): Promise<void> {
    if (options.restart !== false) this.stop();
    const generation = this.playbackGeneration;
    await this.initialize();
    if (this.destroyed || generation !== this.playbackGeneration) return;
    const startTime = this.options.audioContext.currentTime;
    if (options.restart !== false || this.audioClockStart === undefined)
      this.audioClockStart = startTime;
    for (const emitter of this.emitters) {
      if (this.graphEmitters.has(emitter.index)) continue;
      for (const sourceIndex of emitter.definition.sources || []) {
        if (options.sourceIndices && !options.sourceIndices.includes(sourceIndex)) continue;
        this.startSource(sourceIndex, startTime, options.autoplayOnly, gain =>
          gain.connect(emitter.panner || emitter.gain)
        );
      }
    }
    for (const sourceIndex of this.graphSources) {
      if (options.sourceIndices && !options.sourceIndices.includes(sourceIndex)) continue;
      this.startSource(sourceIndex, startTime, options.autoplayOnly, gain => {
        for (const graph of this.graphs.values()) graph.connectSource(sourceIndex, gain);
      });
    }
  }

  /** Change a graph gain using its authored interpolation and duration. */
  setGraphGain(graphIndex: number, nodeIndex: number, gain: number): void {
    // Graph and node indices follow the resolved processing graph arrays.
    const graph = this.graphs.get(graphIndex);
    assert(!this.destroyed && graph);
    graph.setGain(nodeIndex, gain);
  }

  /** Performs the start source operation. */
  private startSource(
    sourceIndex: number,
    startTime: number,
    autoplayOnly: boolean | undefined,
    connect: (gain: GainNode) => void
  ): void {
    const definition = this.definition.sources[sourceIndex];
    assert(definition);
    if (autoplayOnly && !definition.autoPlay) return;
    const context = this.options.audioContext;
    const extended = definition.graph;
    const oscillator = extended?.oscillator;
    assert(!(definition.audio !== undefined && oscillator));
    let source: AudioBufferSourceNode | OscillatorNode;
    if (oscillator) {
      const node = context.createOscillator();
      node.frequency.value = oscillator.frequency ?? 440;
      node.detune.value = oscillator.detune ?? 0;
      // The initial procedural profile supports the standard square duty cycle.
      assert(oscillator.pulseWidth === undefined || oscillator.pulseWidth === 0.5);
      if (oscillator.type === 'custom') {
        assert(oscillator.periodicWave);
        node.setPeriodicWave(
          context.createPeriodicWave(
            new Float32Array(oscillator.periodicWave.real),
            new Float32Array(oscillator.periodicWave.imag)
          )
        );
      } else node.type = oscillator.type;
      source = node;
    } else {
      const node = context.createBufferSource();
      assert(definition.audio !== undefined);
      node.buffer = this.buffers.get(definition.audio)!;
      node.loop = definition.loop ?? false;
      node.loopStart = extended?.loopStart ?? 0;
      node.loopEnd = extended?.loopEnd ?? 0;
      node.playbackRate.value = definition.playbackRate ?? 1;
      source = node;
    }
    if (extended?.channelInterpretation)
      source.channelInterpretation = extended.channelInterpretation;
    const gain = this.options.audioContext.createGain();
    gain.gain.value = definition.gain ?? 1;
    source.connect(gain);
    connect(gain);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      this.playing.delete(source);
    };
    this.playing.set(source, gain);
    const scheduledTime =
      extended?.when === undefined
        ? startTime
        : Math.max(startTime, this.audioClockStart! + extended.when);
    if (source instanceof AudioBufferSourceNode) {
      if (extended?.duration === undefined) source.start(scheduledTime, extended?.offset ?? 0);
      else source.start(scheduledTime, extended.offset ?? 0, extended.duration);
    } else {
      source.start(scheduledTime);
      if (extended?.duration !== undefined) source.stop(scheduledTime + extended.duration);
    }
  }

  /** Performs the stop operation. */
  stop(): void {
    this.playbackGeneration++;
    for (const [source, gain] of this.playing) {
      source.onended = null;
      source.stop();
      source.disconnect();
      gain.disconnect();
    }
    this.playing.clear();
    for (const graph of this.graphs.values()) {
      if (this.destroyed) graph.destroy();
      else graph.reset();
    }
    for (const bus of this.reverbBuses.values()) bus.reset();
  }

  /** Call after animation updates, with the camera's inverse view matrix. Distances are in meters. */
  update(listenerMatrix: Matrix4): void {
    if (this.destroyed) return;
    const environmentDefinition = this.options.environment;
    if (environmentDefinition) {
      const bindings: {
        /** Index of this entry in its containing collection. */
        index: number;
        /** Node. */
        node: GroupNode;
        /** Matrix representing the transform. */
        matrix: Matrix4;
      }[] = [];
      this.scene.preorderTraversal((runtimeNode, {worldMatrix}) => {
        const binding = this.nodeBindings.get(runtimeNode as GroupNode);
        if (binding?.listener !== undefined)
          bindings.push({
            index: binding.listener,
            node: binding.node,
            matrix: new Matrix4(worldMatrix)
          });
      });
      const selected =
        bindings.find(binding => binding.index === this.options.activeListener) ??
        bindings.find(binding => binding.node === this.options.activeCameraNode) ??
        bindings[0];
      const listenerDefinition = selected
        ? environmentDefinition.listeners?.[selected.index]
        : undefined;
      if (selected && listenerDefinition && this.options.listenerPose !== 'viewer')
        listenerMatrix = selected.matrix;
      this.listenerGain.gain.value = listenerDefinition?.gain ?? 1;
      for (const emitter of this.emitters) {
        if (emitter.panner)
          emitter.panner.panningModel =
            listenerDefinition?.spatializationModel === 'HRTF' ? 'HRTF' : 'equalpower';
      }
    }
    const listenerPosition = listenerMatrix.getTranslation();
    const zones: AudioEnvironmentZone[] = [];
    this.scene.preorderTraversal((runtimeNode, {worldMatrix}) => {
      const zone = this.nodeBindings.get(runtimeNode as GroupNode)?.zone;
      if (zone?.shape) zones.push({...zone, worldMatrix: new Matrix4(worldMatrix)});
    });
    const selectedZone = selectAudioEnvironmentZone(zones, listenerPosition);
    const defaultEnvironment = this.options.defaultEnvironment;
    for (const send of this.environmentSends) {
      const environment = send.forced ?? selectedZone?.environment ?? defaultEnvironment;
      const weight = send.forced !== undefined ? 1 : (selectedZone?.weight ?? 1);
      const outside = selectedZone?.outsideEnvironment ?? defaultEnvironment;
      send.gain.gain.value =
        send.level *
        ((send.environment === environment ? weight : 0) +
          (send.forced === undefined && send.environment === outside ? 1 - weight : 0));
    }
    const listenerForward = new Vector3(0, 0, -1).transformAsVector(listenerMatrix).normalize();
    const listenerUp = new Vector3(0, 1, 0).transformAsVector(listenerMatrix).normalize();
    const listener = this.options.audioContext.listener;
    listener.positionX.value = listenerPosition[0];
    listener.positionY.value = listenerPosition[1];
    listener.positionZ.value = listenerPosition[2];
    listener.forwardX.value = listenerForward[0];
    listener.forwardY.value = listenerForward[1];
    listener.forwardZ.value = listenerForward[2];
    listener.upX.value = listenerUp[0];
    listener.upY.value = listenerUp[1];
    listener.upZ.value = listenerUp[2];
    this.scene.preorderTraversal((node, {worldMatrix}) => {
      for (const emitter of this.emitters) {
        if (emitter.node !== node || !emitter.panner) continue;
        const position = worldMatrix.getTranslation();
        const direction = new Vector3(0, 0, -1).transformAsVector(worldMatrix).normalize();
        const panner = emitter.panner;
        panner.positionX.value = position[0];
        panner.positionY.value = position[1];
        panner.positionZ.value = position[2];
        panner.orientationX.value = direction[0];
        panner.orientationY.value = direction[1];
        panner.orientationZ.value = direction[2];
        const distance = Math.hypot(
          ...position.map((value, index) => value - listenerPosition[index])
        );
        if (emitter.airFilter) {
          const positional = emitter.definition.positional!;
          const fraction = Math.min(
            1,
            Math.max(
              0,
              (distance - (positional.refDistance ?? 1)) /
                (positional.maxDistance! - (positional.refDistance ?? 1))
            )
          );
          const cutoff = positional.airAbsorption?.cutoffAtMaxDistance ?? 5000;
          emitter.airFilter.frequency.value = Math.exp(
            Math.log(20000) + fraction * (Math.log(Math.max(1, cutoff)) - Math.log(20000))
          );
        }
        emitter.gain.gain.value =
          (emitter.definition.gain ?? 1) * getDistanceGain(emitter.definition.positional, distance);
      }
    });
  }

  /** Disconnect owned nodes and cancel pending loads; never closes the borrowed context. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.abortController.abort();
    this.stop();
    for (const emitter of this.emitters) {
      emitter.panner?.disconnect();
      emitter.airFilter?.disconnect();
      emitter.gain.disconnect();
    }
    for (const bus of this.reverbBuses.values()) bus.destroy();
    this.reverbBuses.clear();
    for (const direct of this.directGains) direct.disconnect();
    this.gain.disconnect();
    this.listenerGain.disconnect();
    this.buffers.clear();
  }

  /** Adds emitter. */
  private addEmitter(index: number, node?: GroupNode): void {
    const definition = this.definition.emitters[index];
    // Positional emitters require a node; custom emitter shapes are not supported.
    assert(
      definition && (definition.type === 'global' || (definition.type === 'positional' && node))
    );
    assert(
      !definition.positional?.shapeType ||
        ['cone', 'omnidirectional'].includes(definition.positional.shapeType)
    );
    for (const sourceIndex of this.graphEmitters.has(index) ? [] : definition.sources || []) {
      // Every source must reference an audio payload.
      const source = this.definition.sources[sourceIndex];
      assert(
        source &&
          (source.audio !== undefined
            ? this.definition.audio[source.audio]
            : source.graph?.oscillator)
      );
    }
    const gain = this.options.audioContext.createGain();
    gain.gain.value = definition.gain ?? 1;
    const direct = this.options.audioContext.createGain();
    direct.gain.value = definition.environment?.directLevel ?? 1;
    gain.connect(direct);
    direct.connect(this.gain);
    this.directGains.push(direct);
    const binding: EmitterBinding = {index, definition, node, gain};
    this.emitters.push(binding);
    if (definition.type === 'positional') {
      const panner = this.options.audioContext.createPanner();
      binding.panner = panner;
      panner.panningModel = 'HRTF';
      // Compute draft distance attenuation explicitly: maxDistance=0 means unbounded.
      panner.rolloffFactor = 0;
      const positional = definition.positional;
      if (positional?.shapeType === 'cone') {
        panner.coneInnerAngle = ((positional.coneInnerAngle ?? Math.PI * 2) * 180) / Math.PI;
        panner.coneOuterAngle = ((positional.coneOuterAngle ?? Math.PI * 2) * 180) / Math.PI;
        panner.coneOuterGain = positional.coneOuterGain ?? 0;
      }
      const airAbsorption = positional?.airAbsorption;
      if (
        airAbsorption?.enabled &&
        (positional?.maxDistance ?? 0) > (positional?.refDistance ?? 1)
      ) {
        const filter = this.options.audioContext.createBiquadFilter();
        filter.type = 'lowpass';
        filter.Q.value = Math.SQRT1_2;
        filter.frequency.value = 20000;
        binding.airFilter = filter;
        panner.connect(filter);
        filter.connect(gain);
      } else panner.connect(gain);
    }
  }

  /** Loads buffers. */
  private async loadBuffers(): Promise<void> {
    const {audioContext, baseUrl} = this.options;
    const sourceIndices = new Set([
      ...this.graphSources,
      ...this.emitters
        .filter(emitter => !this.graphEmitters.has(emitter.index))
        .flatMap(emitter => emitter.definition.sources || [])
    ]);
    const audioIndices = new Set(
      [...sourceIndices].map(index => {
        const source = this.definition.sources[index];
        assert(
          source &&
            (source.audio !== undefined
              ? this.definition.audio[source.audio]
              : source.graph?.oscillator)
        );
        return source.audio;
      })
    );
    const environments = this.options.environment?.environments;
    for (const environment of environments || []) {
      if (environment.reverb?.type === 'impulseResponse' && environment.reverb.audio !== undefined)
        audioIndices.add(environment.reverb.audio);
    }
    const buffers = await Promise.all(
      [...audioIndices]
        .filter((index): index is number => index !== undefined)
        .map(async audioIndex => {
          const definition = this.definition.audio[audioIndex];
          let bytes: ArrayBuffer;
          if (definition.data !== undefined) {
            const data = definition.data;
            bytes = ArrayBuffer.isView(data)
              ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength).slice().buffer
              : data.slice(0);
          } else {
            const response = await (this.options.fetch || fetch)(
              new URL(definition.uri!, baseUrl),
              {
                signal: this.abortController.signal
              }
            );
            if (!response.ok) throw new Error(`Audio fetch failed: ${response.status}`);
            bytes = await response.arrayBuffer();
          }
          return [audioIndex, await audioContext.decodeAudioData(bytes)] as const;
        })
    );
    if (!this.destroyed) {
      this.buffers = new Map(buffers);
      environments?.forEach((environment, index) => {
        const reverb = environment.reverb;
        if (!reverb) return;
        const response =
          reverb.type === 'impulseResponse'
            ? this.buffers.get(reverb.audio!)
            : createParametricAudioResponse(audioContext, reverb);
        assert(response);
        const bus = new AudioReverbBus(audioContext, response, this.gain, {
          ...reverb,
          normalize: reverb.type === 'impulseResponse' ? reverb.normalize : false
        });
        this.reverbBuses.set(index, bus);
        const defaultEnvironment = this.options.defaultEnvironment;
        for (const emitter of this.emitters) {
          const send = emitter.definition.environment;
          const level = send?.reverbLevel ?? (emitter.definition.type === 'positional' ? 1 : 0);
          const gain = bus.connectSend(
            emitter.gain,
            (send?.environment ?? defaultEnvironment) === index ? level : 0
          );
          this.environmentSends.push({gain, environment: index, forced: send?.environment, level});
        }
      });
    }
  }
}

/** Returns distance gain. */
function getDistanceGain(
  positional: AudioDefinition['emitters'][number]['positional'] = {},
  distance: number
): number {
  const reference = positional.refDistance ?? 1;
  const maximum = positional.maxDistance || Infinity;
  const clamped = Math.max(reference, Math.min(distance, maximum));
  const rolloff = positional.rolloffFactor ?? 1;
  switch (positional.distanceModel) {
    case 'linear':
      return maximum <= reference
        ? distance <= reference
          ? 1
          : 0
        : Math.max(0, 1 - (rolloff * (clamped - reference)) / (maximum - reference));
    case 'exponential':
      return (clamped / reference) ** -rolloff;
    default:
      return reference / (reference + rolloff * (clamped - reference));
  }
}
