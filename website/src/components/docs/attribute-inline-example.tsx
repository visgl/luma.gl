// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import React, {useState} from 'react';

/** Each 16-byte record contains two possible positions. */
const VALUES = new Float32Array([
  -0.75, -0.5, -0.5, 0.75, 0, 0.75, 0, -0.75, 0.75, -0.5, 0.75, 0.5, -0.5, 0, 0.5, 0, 0.25, 0.75,
  -0.75, -0.5
]);

/** Trace three float32x2 fetches through the same interleaved byte buffer. */
export function AttributeInlineExample(): React.JSX.Element {
  const [selected, setSelected] = useState(1);
  const [stride, setStride] = useState(16);
  const [offset, setOffset] = useState(0);
  const addresses = [0, 1, 2].map(index => offset + index * stride);
  const start = addresses[selected];
  const points = addresses.map(address => {
    const index = address / Float32Array.BYTES_PER_ELEMENT;
    return [120 + 120 * VALUES[index], 100 - 96 * VALUES[index + 1]];
  });
  return (
    <div
      role="group"
      aria-label="Vertex attribute fetch"
      style={{
        padding: 16,
        border: '1px solid var(--ifm-color-emphasis-300)',
        borderRadius: 10,
        marginBottom: 24
      }}
    >
      <div style={{display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center'}}>
        <div
          style={{position: 'relative', flex: '1 1 220px', background: '#0b192d', borderRadius: 8}}
        >
          <svg viewBox="0 0 240 200" style={{display: 'block', width: '100%'}} aria-hidden="true">
            <polygon
              points={points.map(point => point.join(',')).join(' ')}
              fill="#16496a"
              stroke="#40cff7"
              strokeWidth="2"
            />
          </svg>
          {points.map(([horizontal, vertical], index) => (
            <button
              type="button"
              key={index}
              aria-label={`Vertex ${index}`}
              aria-pressed={selected === index}
              onClick={() => setSelected(index)}
              style={{
                position: 'absolute',
                left: `${horizontal / 2.4}%`,
                top: `${vertical / 2}%`,
                transform: 'translate(-50%,-50%)',
                cursor: 'pointer',
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: selected === index ? '#ffb42e' : '#65dcff',
                border: 0,
                color: '#09162b',
                fontWeight: 700
              }}
            >
              {index}
            </button>
          ))}
        </div>
        <div
          style={{
            flex: '1 1 250px',
            display: 'grid',
            gridTemplateColumns: 'auto repeat(4,1fr)',
            gap: 4,
            textAlign: 'center',
            fontFamily: 'monospace',
            fontSize: 14
          }}
        >
          <strong>Byte</strong>
          {[0, 4, 8, 12].map(column => (
            <strong key={column}>+{column}</strong>
          ))}
          {[0, 16, 32, 48, 64].map(row => (
            <React.Fragment key={row}>
              <strong>{row}</strong>
              {[0, 4, 8, 12].map(column => {
                const address = row + column;
                const active = address === start || address === start + 4;
                return (
                  <span
                    key={column}
                    style={{
                      background: active ? '#ffb42e' : 'var(--ifm-color-emphasis-100)',
                      color: active ? '#09162b' : 'inherit',
                      borderRadius: 4,
                      paddingBlock: 4
                    }}
                  >
                    {VALUES[address / 4]}
                  </span>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>
      <div style={{display: 'flex', gap: 16, flexWrap: 'wrap', marginBlock: 12}}>
        <label>
          Stride{' '}
          <select value={stride} onChange={event => setStride(Number(event.currentTarget.value))}>
            <option value={16}>16 bytes</option>
            <option value={32}>32 bytes</option>
          </select>
        </label>
        <label>
          Offset{' '}
          <select value={offset} onChange={event => setOffset(Number(event.currentTarget.value))}>
            <option value={0}>0 bytes</option>
            <option value={8}>8 bytes</option>
          </select>
        </label>
      </div>
      <output>
        Vertex {selected} reads bytes {start}–{start + 7}. Its first byte is{' '}
        <code>
          {selected} × {stride} + {offset} = {start}
        </code>
        .
      </output>
    </div>
  );
}
