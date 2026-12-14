// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Device} from './device';

export function validateRequiredFeatures(device: Device): void {
  const missing = device.props.requiredFeatures?.filter(feature => !device.features.has(feature));
  if (missing?.length) {
    device.destroy();
    throw new Error(`Missing required features: ${missing.join(', ')}`);
  }
}
