// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

export const WGSL_BINDABLE_VARIABLE_PATTERN =
  '(?:var<\\s*(uniform|storage(?:\\s*,\\s*[A-Za-z_][A-Za-z0-9_]*)?)\\s*>|var)\\s+([A-Za-z_][A-Za-z0-9_]*)';
const WGSL_BINDING_DECLARATION_SEPARATOR_PATTERN = '\\s*';

export const MODULE_WGSL_BINDING_DECLARATION_REGEXES = [
  new RegExp(
    `@binding\\(\\s*(auto|\\d+)\\s*\\)${WGSL_BINDING_DECLARATION_SEPARATOR_PATTERN}@group\\(\\s*(\\d+)\\s*\\)${WGSL_BINDING_DECLARATION_SEPARATOR_PATTERN}${WGSL_BINDABLE_VARIABLE_PATTERN}`,
    'g'
  ),
  new RegExp(
    `@group\\(\\s*(\\d+)\\s*\\)${WGSL_BINDING_DECLARATION_SEPARATOR_PATTERN}@binding\\(\\s*(auto|\\d+)\\s*\\)${WGSL_BINDING_DECLARATION_SEPARATOR_PATTERN}${WGSL_BINDABLE_VARIABLE_PATTERN}`,
    'g'
  )
] as const;

export const WGSL_BINDING_DECLARATION_REGEXES = [
  new RegExp(
    `@binding\\(\\s*(auto|\\d+)\\s*\\)${WGSL_BINDING_DECLARATION_SEPARATOR_PATTERN}@group\\(\\s*(\\d+)\\s*\\)${WGSL_BINDING_DECLARATION_SEPARATOR_PATTERN}${WGSL_BINDABLE_VARIABLE_PATTERN}`,
    'g'
  ),
  new RegExp(
    `@group\\(\\s*(\\d+)\\s*\\)${WGSL_BINDING_DECLARATION_SEPARATOR_PATTERN}@binding\\(\\s*(auto|\\d+)\\s*\\)${WGSL_BINDING_DECLARATION_SEPARATOR_PATTERN}${WGSL_BINDABLE_VARIABLE_PATTERN}`,
    'g'
  )
] as const;

export const WGSL_EXPLICIT_BINDING_DECLARATION_REGEXES = [
  new RegExp(
    `@binding\\(\\s*(\\d+)\\s*\\)${WGSL_BINDING_DECLARATION_SEPARATOR_PATTERN}@group\\(\\s*(\\d+)\\s*\\)${WGSL_BINDING_DECLARATION_SEPARATOR_PATTERN}${WGSL_BINDABLE_VARIABLE_PATTERN}`,
    'g'
  ),
  new RegExp(
    `@group\\(\\s*(\\d+)\\s*\\)${WGSL_BINDING_DECLARATION_SEPARATOR_PATTERN}@binding\\(\\s*(\\d+)\\s*\\)${WGSL_BINDING_DECLARATION_SEPARATOR_PATTERN}${WGSL_BINDABLE_VARIABLE_PATTERN}`,
    'g'
  )
] as const;

const WGSL_AUTO_BINDING_DECLARATION_REGEXES = [
  new RegExp(
    `@binding\\(\\s*(auto)\\s*\\)\\s*@group\\(\\s*(\\d+)\\s*\\)\\s*${WGSL_BINDABLE_VARIABLE_PATTERN}`,
    'g'
  ),
  new RegExp(
    `@group\\(\\s*(\\d+)\\s*\\)\\s*@binding\\(\\s*(auto)\\s*\\)\\s*${WGSL_BINDABLE_VARIABLE_PATTERN}`,
    'g'
  ),
  new RegExp(
    `@binding\\(\\s*(auto)\\s*\\)\\s*@group\\(\\s*(\\d+)\\s*\\)(?:[\\s\\n\\r]*@[A-Za-z_][^\\n\\r]*)*[\\s\\n\\r]*${WGSL_BINDABLE_VARIABLE_PATTERN}`,
    'g'
  ),
  new RegExp(
    `@group\\(\\s*(\\d+)\\s*\\)\\s*@binding\\(\\s*(auto)\\s*\\)(?:[\\s\\n\\r]*@[A-Za-z_][^\\n\\r]*)*[\\s\\n\\r]*${WGSL_BINDABLE_VARIABLE_PATTERN}`,
    'g'
  )
] as const;

export type WGSLBindingDeclarationMatch = {
  match: string;
  index: number;
  length: number;
  bindingToken: string;
  groupToken: string;
  accessDeclaration?: string;
  name: string;
};

/** Replace comments with spaces while preserving UTF-16 offsets and line endings. */
export function maskWGSLComments(source: string): string {
  const tokens = /\/\/[^\r\n]*|\/\*|"/g;
  let maskedSource = '';
  let copyFrom = 0;
  for (let token = tokens.exec(source); token; token = tokens.exec(source)) {
    if (token[0] === '"') {
      // Skip escaped characters, including escaped quotes and backslashes.
      while (tokens.lastIndex < source.length) {
        const character = source[tokens.lastIndex++];
        if (character === '"') break;
        if (character === '\\') tokens.lastIndex++;
      }
      continue;
    }

    maskedSource += source.slice(copyFrom, token.index);
    if (token[0] === '/*') {
      tokens.lastIndex = findBlockCommentEnd(source, tokens.lastIndex);
      maskedSource += source
        .slice(token.index, tokens.lastIndex)
        .replace(/[^\r\n]+/g, line => ' '.repeat(line.length));
    } else {
      maskedSource += ' '.repeat(token[0].length);
    }
    copyFrom = tokens.lastIndex;
  }
  return copyFrom ? maskedSource + source.slice(copyFrom) : source;
}

/** Inside a block comment only nested delimiters matter. An unclosed block runs to EOF. */
function findBlockCommentEnd(source: string, start: number): number {
  const delimiters = /\/\*|\*\//g;
  delimiters.lastIndex = start;
  let depth = 1;
  for (let delimiter = delimiters.exec(source); delimiter; delimiter = delimiters.exec(source)) {
    depth += delimiter[0] === '/*' ? 1 : -1;
    if (depth === 0) return delimiters.lastIndex;
  }
  return source.length;
}

export function getWGSLBindingDeclarationMatches(
  source: string,
  regexes: readonly RegExp[]
): WGSLBindingDeclarationMatch[] {
  const maskedSource = maskWGSLComments(source);
  const matches: WGSLBindingDeclarationMatch[] = [];

  for (const regex of regexes) {
    regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    match = regex.exec(maskedSource);
    while (match) {
      const isBindingFirst = regex === regexes[0];
      const index = match.index;
      const length = match[0].length;
      matches.push({
        match: source.slice(index, index + length),
        index,
        length,
        bindingToken: match[isBindingFirst ? 1 : 2],
        groupToken: match[isBindingFirst ? 2 : 1],
        accessDeclaration: match[3]?.trim(),
        name: match[4]
      });
      match = regex.exec(maskedSource);
    }
  }

  return matches.sort((left, right) => left.index - right.index);
}

export function replaceWGSLBindingDeclarationMatches(
  source: string,
  regexes: readonly RegExp[],
  replacer: (match: WGSLBindingDeclarationMatch) => string
): string {
  const matches = getWGSLBindingDeclarationMatches(source, regexes);
  if (!matches.length) {
    return source;
  }

  let relocatedSource = '';
  let lastIndex = 0;

  for (const match of matches) {
    relocatedSource += source.slice(lastIndex, match.index);
    relocatedSource += replacer(match);
    lastIndex = match.index + match.length;
  }

  relocatedSource += source.slice(lastIndex);
  return relocatedSource;
}

export function hasWGSLAutoBinding(source: string): boolean {
  return /@binding\(\s*auto\s*\)/.test(maskWGSLComments(source));
}

export function getFirstWGSLAutoBindingDeclarationMatch(
  source: string,
  regexes: readonly RegExp[]
): WGSLBindingDeclarationMatch | undefined {
  const autoBindingRegexes =
    regexes === MODULE_WGSL_BINDING_DECLARATION_REGEXES ||
    regexes === WGSL_BINDING_DECLARATION_REGEXES
      ? WGSL_AUTO_BINDING_DECLARATION_REGEXES
      : regexes;

  return getWGSLBindingDeclarationMatches(source, autoBindingRegexes).find(
    declarationMatch => declarationMatch.bindingToken === 'auto'
  );
}
