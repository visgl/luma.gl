// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Create a bottom bar from a lesson's trusted, static form markup. */
export function createTutorialControls(
  label: string,
  markup: string,
  updateSettings: (values: FormData) => void
): HTMLFormElement {
  const form = document.createElement('form');
  form.className = 'luma-tutorial-controls';
  form.setAttribute('aria-label', label);
  form.innerHTML = `<style>
    .luma-tutorial-controls {
      position: absolute;
      bottom: max(12px, env(safe-area-inset-bottom));
      left: 50%;
      transform: translateX(-50%);
      width: max-content;
      max-width: calc(100% - 24px);
      max-height: 45%;
      overflow: auto;
      box-sizing: border-box;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 6px 14px;
      margin: 0;
      padding: 8px 12px;
      color: #f1f6ff;
      background: #101d31f2;
      border: 1px solid #bce8ff33;
      border-radius: 12px;
      box-shadow: 0 4px 16px #0003;
      color-scheme: dark;
      accent-color: #70dedc;
      font: 13px/1.4 system-ui, sans-serif;
    }
    .luma-tutorial-controls label {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 0;
      min-height: 32px;
    }
    .luma-tutorial-controls input[type=range] { width: 84px; margin: 0; }
    .luma-tutorial-controls :is(button, select) {
      min-height: 32px;
      padding: 4px 9px;
      background: #1d304a;
      color: inherit;
      border: 1px solid #bce8ff44;
      border-radius: 6px;
      font: inherit;
      cursor: pointer;
    }
    .luma-tutorial-controls :focus-visible { outline: 2px solid #70dedc; outline-offset: 2px; }
  </style>${markup}`;
  form.onsubmit = event => event.preventDefault();
  form.oninput = () => updateSettings(new FormData(form));
  // The reset event runs before the browser restores the original values.
  form.addEventListener('reset', () => queueMicrotask(() => updateSettings(new FormData(form))));
  updateSettings(new FormData(form));
  return form;
}
