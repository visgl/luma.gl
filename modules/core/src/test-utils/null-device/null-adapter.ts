// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Adapter, DeviceProps} from '@luma.gl/core/api';
import {validateRequiredFeatures} from '../../api/adapter/validate-required-features';
import {NullDevice} from './null-device';

export class NullAdapter extends Adapter {
  /** type of device's created by this adapter */
  readonly type: NullDevice['type'] = 'null';

  constructor() {
    super();
    // @ts-ignore DEPRECATED For backwards compatibility luma.registerDevices
    NullDevice.adapter = this;
  }

  isSupported(): boolean {
    return true;
  }

  isDeviceHandle(handle: any): boolean {
    return handle === null;
  }

  async attach(handle: null, props: DeviceProps = {}): Promise<NullDevice> {
    return new NullDevice(props);
  }

  async create(props: DeviceProps = {}): Promise<NullDevice> {
    const device = new NullDevice(props);
    validateRequiredFeatures(device);
    return device;
  }
}

export const nullAdapter = new NullAdapter();
