// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {assert} from '../api/utils/assert';
import type {ShaderInjectionTargetRegistry} from '../api/shader-assembly/shader-injection-targets';
import {maskWGSLComments} from './wgsl-binding-scan';

type Stage = 'vertex' | 'fragment';
type FunctionRange = {
  name: string;
  start: number;
  end: number;
  nameStart: number;
  bodyStart: number;
  entryStage?: Stage;
  calls: string[];
  stages: Set<Stage>;
};

/** Private emitted names for targets declared in both render stages. */
export function getWGSLInjectionTargetNames(
  targets: ShaderInjectionTargetRegistry,
  source = ''
): Map<string, Record<Stage, string>> {
  const names = new Map<string, Record<Stage, string>>();
  let usedNames: Set<string> | undefined;
  for (const key of Object.keys(targets.vertex)) {
    const name = key.slice(3);
    if (targets.fragment[`fs:${name}`]) {
      // Only targets shared across stages need private, collision-free names.
      usedNames ??= collectUsedNames(targets, source);
      names.set(name, {
        vertex: allocateName(`_luma_vertex_target_${name}`, usedNames),
        fragment: allocateName(`_luma_fragment_target_${name}`, usedNames)
      });
    }
  }
  return names;
}

function collectUsedNames(targets: ShaderInjectionTargetRegistry, source: string): Set<string> {
  const declarations = Object.values(targets).flatMap(stage =>
    Object.entries(stage).map(
      ([key, target]) =>
        `${key.slice(3)}\n${target.signature}\n${target.header || ''}\n${target.footer || ''}`
    )
  );
  return getLumaIdentifiers(maskWGSLComments(`${source}\n${declarations.join('\n')}`));
}

/** Resolve public target calls by stage, specializing helpers shared by both entry points. */
export function resolveWGSLInjectionTargetNames(
  source: string,
  targets: ShaderInjectionTargetRegistry,
  targetNames = getWGSLInjectionTargetNames(targets)
): string {
  if (!targetNames.size) return source;

  const masked = maskWGSLComments(source);
  const functions = new Map<string, FunctionRange>();
  const pattern = /((?:@\w+(?:\([^)]*\))?\s*)*)\bfn\s+([_\p{XID_Start}][\p{XID_Continue}]*)\s*\(/gu;
  for (let match = pattern.exec(masked); match; match = pattern.exec(masked)) {
    const bodyStart = masked.indexOf('{', pattern.lastIndex);
    let end = bodyStart + 1;
    let depth = 1;
    for (; end < masked.length && depth; end++) {
      if (masked[end] === '{') depth++;
      if (masked[end] === '}') depth--;
    }
    // Assembly expects syntactically valid WGSL function declarations.
    assert(bodyStart >= 0 && depth === 0);
    const name = match[2];
    const nameStart = match.index + match[0].lastIndexOf(name);
    const calls = getWGSLCalls(masked.slice(bodyStart + 1, end - 1)).map(call => call.name);
    functions.set(name, {
      name,
      start: match.index,
      end,
      nameStart,
      bodyStart,
      calls,
      stages: new Set(),
      entryStage: /@vertex\b/.test(match[1])
        ? 'vertex'
        : /@fragment\b/.test(match[1])
          ? 'fragment'
          : undefined
    });
    pattern.lastIndex = end;
  }

  // Only calls to functions and targets in this source can change stage or affected state.
  // Keep the first call of each name, so that visits and the affected order do not change.
  for (const shaderFunction of functions.values()) {
    shaderFunction.calls = [
      ...new Set(shaderFunction.calls.filter(call => functions.has(call) || targetNames.has(call)))
    ];
  }

  function visit(name: string, stage: Stage): void {
    const shaderFunction = functions.get(name);
    if (!shaderFunction || shaderFunction.stages.has(stage)) return;
    shaderFunction.stages.add(stage);
    for (const call of shaderFunction.calls) {
      visit(targetNames.get(call)?.[stage] || call, stage);
    }
  }
  for (const shaderFunction of functions.values()) {
    if (shaderFunction.entryStage) visit(shaderFunction.name, shaderFunction.entryStage);
  }
  // Target bodies also have a known stage, including targets unused by this application.
  for (const stage of ['vertex', 'fragment'] as const) {
    for (const key of Object.keys(targets[stage])) {
      const name = key.slice(3);
      visit(targetNames.get(name)?.[stage] || name, stage);
    }
  }

  const affected = new Set<string>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const shaderFunction of functions.values()) {
      if (
        !affected.has(shaderFunction.name) &&
        shaderFunction.calls.some(call => targetNames.has(call) || affected.has(call))
      ) {
        affected.add(shaderFunction.name);
        changed = true;
      }
    }
  }

  const helperNames = new Map<string, Record<Stage, string>>();
  const usedNames = getLumaIdentifiers(masked);
  for (const name of affected) {
    if (functions.get(name)?.stages.size === 2) {
      helperNames.set(name, {
        vertex: allocateName(`_luma_vertex_helper_${name}`, usedNames),
        fragment: allocateName(`_luma_fragment_helper_${name}`, usedNames)
      });
    }
  }

  function getCallName(name: string, stage: Stage): string {
    const targetName = targetNames.get(name)?.[stage];
    if (targetName) return targetName;
    return helperNames.get(name)?.[stage] || name;
  }

  // Replace from the end to preserve offsets in the original, comment-masked source.
  for (const shaderFunction of [...functions.values()].reverse()) {
    if (!affected.has(shaderFunction.name)) continue;
    if (!shaderFunction.stages.size) {
      throw new Error(`Cannot infer WGSL target stage in ${shaderFunction.name}`);
    }
    const variants: string[] = [];
    const start = shaderFunction.start;
    for (const stage of shaderFunction.stages) {
      let text = source.slice(start, shaderFunction.end);
      const body = masked.slice(shaderFunction.bodyStart + 1, shaderFunction.end - 1);
      const calls = getWGSLCalls(body);
      for (let callIndex = calls.length - 1; callIndex >= 0; callIndex--) {
        const call = calls[callIndex];
        const offset = shaderFunction.bodyStart + 1 + call.index - start;
        const replacement = getCallName(call.name, stage);
        text = text.slice(0, offset) + replacement + text.slice(offset + call.name.length);
      }
      const offset = shaderFunction.nameStart - start;
      text =
        text.slice(0, offset) +
        getCallName(shaderFunction.name, stage) +
        text.slice(offset + shaderFunction.name.length);
      variants.push(text);
    }
    source = source.slice(0, start) + variants.join('\n') + source.slice(shaderFunction.end);
  }
  return source;
}

function allocateName(baseName: string, usedNames: Set<string>): string {
  let name = baseName;
  let suffix = 0;
  while (usedNames.has(name)) name = `${baseName}_${++suffix}`;
  usedNames.add(name);
  return name;
}

type WGSLCall = {name: string; index: number};

const IDENTIFIER_START = /[_\p{XID_Start}]/u;
const IDENTIFIER_CONTINUE = /\p{XID_Continue}/u;
const IDENTIFIER = /[_\p{XID_Start}][\p{XID_Continue}]*/uy;
const CALL_IDENTIFIER = /([_\p{XID_Start}][\p{XID_Continue}]*)(\s*\()?/gu;

/**
 * @internal Find identifiers followed by `(`, with the same results as
 * `/([_\p{XID_Start}][\p{XID_Continue}]*)\s*\(/gu`. That pattern backtracks through each
 * identifier that has no call, so its cost grows with the square of the identifier length.
 */
export function getWGSLCalls(source: string): WGSLCall[] {
  const calls: WGSLCall[] = [];
  CALL_IDENTIFIER.lastIndex = 0;
  for (let match = CALL_IDENTIFIER.exec(source); match; match = CALL_IDENTIFIER.exec(source)) {
    if (match[2] !== undefined) calls.push({name: match[1], index: match.index});
  }
  return calls;
}

/**
 * @internal Identifiers that start with `_luma_`, the only prefix that allocateName() queries. The set
 * holds the same `_luma_` names as `source.match(/[_\p{XID_Start}][\p{XID_Continue}]*\/gu)`,
 * but does not make a string for each identifier in the source.
 */
export function getLumaIdentifiers(source: string): Set<string> {
  const names = new Set<string>();
  for (
    let index = source.indexOf('_luma_');
    index >= 0;
    index = source.indexOf('_luma_', index + 1)
  ) {
    if (!isIdentifierStart(source, index)) continue;
    IDENTIFIER.lastIndex = index;
    names.add(IDENTIFIER.exec(source)![0]);
  }
  return names;
}

/** The global identifier scan starts a token here if no earlier start is in the same run. */
function isIdentifierStart(source: string, index: number): boolean {
  let position = index;
  while (position > 0) {
    const low = source.charCodeAt(position - 1);
    const high = position > 1 ? source.charCodeAt(position - 2) : 0;
    const isPair = low >= 0xdc00 && low <= 0xdfff && high >= 0xd800 && high <= 0xdbff;
    const width = isPair ? 2 : 1;
    const character = source.slice(position - width, position);
    if (!IDENTIFIER_CONTINUE.test(character)) return true;
    if (IDENTIFIER_START.test(character)) return false;
    position -= width;
  }
  return true;
}
