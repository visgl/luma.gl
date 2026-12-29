// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import {
  getQuaternionScaledAxes,
  projectSplatCovarianceToScreen,
  type ProjectedSplatCovariance
} from '@luma.gl/engine/splats';

type Vector3 = [number, number, number];
type Quaternion = [number, number, number, number];
type Covariance2D = [number, number, number];

const VIEWPORT_SIZE: [number, number] = [640, 480];
const FIELD_OF_VIEW_Y = Math.PI / 3;
const CAMERA_POSITION: Vector3 = [0.4, 1.2, 4];
const CAMERA_TARGET: Vector3 = [0, 0.2, 0];

type TestGaussian = {name: string; position: Vector3; scale: Vector3; rotation: Quaternion};

const TEST_GAUSSIANS: TestGaussian[] = [
  {
    name: 'small splat near the view axis',
    position: [0, 0.2, 0],
    scale: [0.01, 0.02, 0.005],
    rotation: [1, 0, 0, 0]
  },
  {
    name: 'large splat near the camera',
    position: [0.3, 0.9, 2.6],
    scale: [0.2, 0.1, 0.35],
    rotation: [0.9, 0.3, -0.2, 0.25]
  },
  {
    name: 'off-axis splat near the image edge',
    position: [-1.6, -0.4, 0.5],
    scale: [0.4, 0.15, 0.3],
    rotation: [0.7, 0.1, 0.7, 0.1]
  },
  {
    name: 'thin splat seen edge-on',
    position: [1.1, 0.8, 1.2],
    scale: [0.3, 0.3, 0.001],
    rotation: [0.5, 0.5, 0.5, 0.5]
  }
];

it('projectSplatCovarianceToScreen matches the f64 EWA reference for a pinhole camera', () => {
  const camera = makePinholeCamera();
  for (const gaussian of TEST_GAUSSIANS) {
    const expected = getReferenceCovariance(camera, gaussian);
    const actual = getCovarianceFromAxes(
      projectSplatCovarianceToScreen({
        ...gaussian,
        modelViewProjectionMatrix: camera.modelViewProjectionMatrix,
        viewportSize: VIEWPORT_SIZE,
        kernel2DSize: 0
      })
    );
    const relativeError = getRelativeCovarianceError(actual, expected);
    expect(
      relativeError < 1e-9,
      `${gaussian.name}: relative covariance error ${relativeError.toExponential(2)}`
    ).toBe(true);
  }
});

it('projectSplatCovarianceToScreen does not depend on the sign of a Gaussian axis', () => {
  const camera = makePinholeCamera();
  for (const gaussian of TEST_GAUSSIANS) {
    // A half turn about the local X axis negates the local Y and Z axes. The Gaussian is the same.
    const flippedRotation = multiplyQuaternions(gaussian.rotation, [0, 1, 0, 0]);
    const props = {
      modelViewProjectionMatrix: camera.modelViewProjectionMatrix,
      viewportSize: VIEWPORT_SIZE,
      kernel2DSize: 0
    };
    const original = getCovarianceFromAxes(projectSplatCovarianceToScreen({...gaussian, ...props}));
    const flipped = getCovarianceFromAxes(
      projectSplatCovarianceToScreen({...gaussian, rotation: flippedRotation, ...props})
    );
    const relativeError = getRelativeCovarianceError(flipped, original);
    expect(
      relativeError < 1e-9,
      `${gaussian.name}: flipped axes change the covariance by ${relativeError.toExponential(2)}`
    ).toBe(true);
  }
});

type PinholeCamera = {
  viewMatrix: number[];
  focalLengthPixels: [number, number];
  modelViewProjectionMatrix: number[];
};

/** Builds a look-at camera with the textbook pinhole focal lengths in pixels. */
function makePinholeCamera(): PinholeCamera {
  const forward = normalize(subtract(CAMERA_TARGET, CAMERA_POSITION));
  const right = normalize(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  // Column-major world-to-camera matrix. The camera looks down -Z.
  const viewMatrix = [
    right[0],
    up[0],
    -forward[0],
    0,
    right[1],
    up[1],
    -forward[1],
    0,
    right[2],
    up[2],
    -forward[2],
    0,
    -dot(right, CAMERA_POSITION),
    -dot(up, CAMERA_POSITION),
    dot(forward, CAMERA_POSITION),
    1
  ];
  const aspect = VIEWPORT_SIZE[0] / VIEWPORT_SIZE[1];
  const focal = 1 / Math.tan(FIELD_OF_VIEW_Y / 2);
  const near = 0.1;
  const far = 100;
  const projectionMatrix = [
    focal / aspect,
    0,
    0,
    0,
    0,
    focal,
    0,
    0,
    0,
    0,
    (far + near) / (near - far),
    -1,
    0,
    0,
    (2 * far * near) / (near - far),
    0
  ];
  return {
    viewMatrix,
    focalLengthPixels: [((focal / aspect) * VIEWPORT_SIZE[0]) / 2, (focal * VIEWPORT_SIZE[1]) / 2],
    modelViewProjectionMatrix: multiplyMatrices(projectionMatrix, viewMatrix)
  };
}

/**
 * EWA splatting reference (Zwicker et al. 2001; Kerbl et al. 2023, eq. 5): Σ' = J W Σ Wᵀ Jᵀ.
 * J is the Jacobian of the pinhole map at the camera-space center, in pixels with Y down.
 */
function getReferenceCovariance(camera: PinholeCamera, gaussian: TestGaussian): Covariance2D {
  const view = camera.viewMatrix;
  const [x, y, z] = transformPoint(view, gaussian.position);
  const [focalX, focalY] = camera.focalLengthPixels;
  // Screen x = cx + fx·x/(-z); screen y = cy - fy·y/(-z).
  const jacobian = [
    [-focalX / z, 0, (focalX * x) / (z * z)],
    [0, focalY / z, (-focalY * y) / (z * z)]
  ];
  const axes = getQuaternionScaledAxes(gaussian.rotation, gaussian.scale);
  let covariance00 = 0;
  let covariance01 = 0;
  let covariance11 = 0;
  for (const axis of axes) {
    const cameraAxis = transformDirection(view, axis as Vector3);
    const screenX = dot(jacobian[0] as Vector3, cameraAxis);
    const screenY = dot(jacobian[1] as Vector3, cameraAxis);
    covariance00 += screenX * screenX;
    covariance01 += screenX * screenY;
    covariance11 += screenY * screenY;
  }
  return [covariance00, covariance01, covariance11];
}

function getCovarianceFromAxes(projected: ProjectedSplatCovariance): Covariance2D {
  const {axis0, axis1} = projected;
  return [
    axis0[0] * axis0[0] + axis1[0] * axis1[0],
    axis0[0] * axis0[1] + axis1[0] * axis1[1],
    axis0[1] * axis0[1] + axis1[1] * axis1[1]
  ];
}

/** Frobenius norm of the difference, relative to the expected matrix. */
function getRelativeCovarianceError(actual: Covariance2D, expected: Covariance2D): number {
  const difference = Math.hypot(
    actual[0] - expected[0],
    Math.SQRT2 * (actual[1] - expected[1]),
    actual[2] - expected[2]
  );
  return difference / Math.hypot(expected[0], Math.SQRT2 * expected[1], expected[2]);
}

function multiplyQuaternions(left: Quaternion, right: Quaternion): Quaternion {
  const [leftW, leftX, leftY, leftZ] = left;
  const [rightW, rightX, rightY, rightZ] = right;
  return [
    leftW * rightW - leftX * rightX - leftY * rightY - leftZ * rightZ,
    leftW * rightX + leftX * rightW + leftY * rightZ - leftZ * rightY,
    leftW * rightY - leftX * rightZ + leftY * rightW + leftZ * rightX,
    leftW * rightZ + leftX * rightY - leftY * rightX + leftZ * rightW
  ];
}

function multiplyMatrices(left: number[], right: number[]): number[] {
  const result = new Array<number>(16).fill(0);
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      for (let index = 0; index < 4; index++) {
        result[column * 4 + row] += left[index * 4 + row] * right[column * 4 + index];
      }
    }
  }
  return result;
}

function transformPoint(matrix: number[], point: Vector3): Vector3 {
  const direction = transformDirection(matrix, point);
  return [direction[0] + matrix[12], direction[1] + matrix[13], direction[2] + matrix[14]];
}

function transformDirection(matrix: number[], direction: Vector3): Vector3 {
  return [
    matrix[0] * direction[0] + matrix[4] * direction[1] + matrix[8] * direction[2],
    matrix[1] * direction[0] + matrix[5] * direction[1] + matrix[9] * direction[2],
    matrix[2] * direction[0] + matrix[6] * direction[1] + matrix[10] * direction[2]
  ];
}

function subtract(left: Vector3, right: Vector3): Vector3 {
  return [left[0] - right[0], left[1] - right[1], left[2] - right[2]];
}

function cross(left: Vector3, right: Vector3): Vector3 {
  return [
    left[1] * right[2] - left[2] * right[1],
    left[2] * right[0] - left[0] * right[2],
    left[0] * right[1] - left[1] * right[0]
  ];
}

function dot(left: Vector3, right: Vector3): number {
  return left[0] * right[0] + left[1] * right[1] + left[2] * right[2];
}

function normalize(vector: Vector3): Vector3 {
  const length = Math.hypot(vector[0], vector[1], vector[2]);
  return [vector[0] / length, vector[1] / length, vector[2] / length];
}
