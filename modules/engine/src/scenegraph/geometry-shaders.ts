// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Clip matrix, normal matrix with roughness, and linear color with metallic. */
export const columns = ['clip0', 'clip1', 'clip2', 'clip3', 'axis0', 'axis1', 'axis2', 'tint'];

/** WebGL vertex stage for rigid opaque surfaces. */
export const vs = `#version 300 es
layout(location=0) in vec3 positions;
layout(location=1) in vec3 normals;
${columns.map((name, i) => 'layout(location=' + (i + 2) + ') in vec4 ' + name + ';').join('\n')}
out vec3 surfaceNormal;
flat out vec4 paint;
flat out float roughness;
void main(){
 gl_Position=mat4(clip0,clip1,clip2,clip3)*vec4(positions,1.);
 surfaceNormal=normalize(mat3(axis0.xyz,axis1.xyz,axis2.xyz)*normals);
 paint=tint;
 roughness=axis0.w;
}`;

/** Simple studio lighting for the experiment. */
export const fs = `#version 300 es
precision highp float;
in vec3 surfaceNormal;
flat in vec4 paint;
flat in float roughness;
out vec4 color;
void main(){
 vec3 n=normalize(surfaceNormal);
 float key=max(dot(n,normalize(vec3(-.45,.8,.5))),0.);
 float rim=max(dot(n,normalize(vec3(.6,.7,-.4))),0.);
 float shine=pow(max(dot(n,normalize(vec3(-.3,.6,.8))),0.),mix(90.,5.,roughness));
 vec3 lit=paint.rgb*(.24+.73*key+.32*rim+.1*n.y)+shine*mix(vec3(.13),paint.rgb,paint.a)*(1.-.7*roughness);
 color=vec4(pow(max(lit,vec3(0.)),vec3(1./2.2)),1.);
}`;

/** WebGPU version of the same vertex and fragment stages. */
export const source = `
struct Output {
 @builtin(position) position: vec4f,
 @location(0) normal: vec3f,
 @location(1) @interpolate(flat) paint: vec4f,
 @location(2) @interpolate(flat) roughness: f32,
}
@vertex fn vertexMain(@location(0) positions:vec3f,@location(1) normals:vec3f,
${columns.map((name, i) => '@location(' + (i + 2) + ') ' + name + ':vec4f').join(',\n')}) -> Output {
 return Output(mat4x4f(clip0,clip1,clip2,clip3)*vec4f(positions,1.0),
 normalize(mat3x3f(axis0.xyz,axis1.xyz,axis2.xyz)*normals),tint,axis0.w);
}
@fragment fn fragmentMain(input:Output) -> @location(0) vec4f {
 let n=normalize(input.normal);
 let key=max(dot(n,normalize(vec3f(-0.45,0.8,0.5))),0.0);
 let rim=max(dot(n,normalize(vec3f(0.6,0.7,-0.4))),0.0);
 let shine=pow(max(dot(n,normalize(vec3f(-0.3,0.6,0.8))),0.0),mix(90.0,5.0,input.roughness));
 let lit=input.paint.rgb*(0.24+0.73*key+0.32*rim+0.1*n.y)+shine*mix(vec3f(0.13),input.paint.rgb,input.paint.a)*(1.0-0.7*input.roughness);
 return vec4f(pow(max(lit,vec3f(0.0)),vec3f(1.0/2.2)),1.0);
}`;
