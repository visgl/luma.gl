// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import {
  getWGSLBindingDeclarationMatches,
  maskWGSLComments,
  WGSL_BINDING_DECLARATION_REGEXES
} from '@luma.gl/shaders/wgsl';

it('masks nested blocks including quotes and line comment markers at any depth', () => {
  const block = '/* outer " // /* middle /* deep */ still hidden */ end */';
  const source = 'a' + block + '/**/b';
  expect(maskWGSLComments(source)).toBe('a' + ' '.repeat(block.length + 4) + 'b');
});

it('keeps comment markers inside quoted strings and resumes after escaped characters', () => {
  const quoted = String.raw`"// text \" /* still quoted */" "backslash \\"`;
  expect(maskWGSLComments(quoted + '/*x*/ok// "')).toBe(quoted + '     ok    ');
  expect(maskWGSLComments('"unterminated // /* \\')).toBe('"unterminated // /* \\');
});

it('preserves CR, LF, CRLF and UTF-16 offsets across comments', () => {
  const prefix = '//🌍\r/*a\r\nb\nc*/';
  const declaration = '@group(0) @binding(auto) var visible: sampler;';
  const source = prefix + declaration;
  expect(maskWGSLComments(source)).toBe('    \r   \r\n \n   ' + declaration);
  const matches = getWGSLBindingDeclarationMatches(source, WGSL_BINDING_DECLARATION_REGEXES);
  expect(matches).toHaveLength(1);
  expect(matches[0].index).toBe(prefix.length);
  expect(matches[0].name).toBe('visible');
});

it('masks an unfinished block to the end of the source without leaking into later calls', () => {
  const comment = '/* outer /* inner */ @group(0) @binding(1) var hidden: sampler;';
  expect(maskWGSLComments(comment)).toBe(' '.repeat(comment.length));
  expect(maskWGSLComments('x// /*\ny')).toBe('x     \ny');
  expect(maskWGSLComments('x / y')).toBe('x / y');
});
