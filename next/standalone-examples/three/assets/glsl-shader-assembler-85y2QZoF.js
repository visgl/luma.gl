import{C as e,E as t,S as n,b as r,c as i,f as a,g as o,h as s,l as c,m as l,o as u,p as d,s as f,w as p,x as m,y as h}from"./get-platform-info-B5MvtH8w.js";function g(e,t){return{name:_(e,t),language:`glsl`,version:v(e)}}function _(e,t=`unnamed`){let n=/#define[^\S\r\n]*SHADER_NAME[^\S\r\n]*([A-Za-z0-9_-]+)\s*/.exec(e);return n?n[1]:t}function v(e){let t=100,n=e.match(/[^\s]+/g);if(n&&n.length>=2&&n[0]===`#version`){let e=parseInt(n[1],10);Number.isFinite(e)&&(t=e)}if(t!==100&&t!==300)throw Error(`Invalid GLSL version ${t}`);return t}function y(e){switch(e?.gpu.toLowerCase()){case`apple`:return`#define APPLE_GPU
// Apple optimizes away the calculation necessary for emulated fp64
#define LUMA_FP64_CODE_ELIMINATION_WORKAROUND 1
#define LUMA_FP32_TAN_PRECISION_WORKAROUND 1
// Intel GPU doesn't have full 32 bits precision in same cases, causes overflow
#define LUMA_FP64_HIGH_BITS_OVERFLOW_WORKAROUND 1
`;case`nvidia`:return`#define NVIDIA_GPU
// Nvidia optimizes away the calculation necessary for emulated fp64
#define LUMA_FP64_CODE_ELIMINATION_WORKAROUND 1
`;case`intel`:return`#define INTEL_GPU
// Intel optimizes away the calculation necessary for emulated fp64
#define LUMA_FP64_CODE_ELIMINATION_WORKAROUND 1
// Intel's built-in 'tan' function doesn't have acceptable precision
#define LUMA_FP32_TAN_PRECISION_WORKAROUND 1
// Intel GPU doesn't have full 32 bits precision in same cases, causes overflow
#define LUMA_FP64_HIGH_BITS_OVERFLOW_WORKAROUND 1
`;case`amd`:return`#define AMD_GPU
`;default:return`#define DEFAULT_GPU
// Prevent driver from optimizing away the calculation necessary for emulated fp64
#define LUMA_FP64_CODE_ELIMINATION_WORKAROUND 1
// Headless Chrome's software shader 'tan' function doesn't have acceptable precision
#define LUMA_FP32_TAN_PRECISION_WORKAROUND 1
// If the GPU doesn't have full 32 bits precision, will causes overflow
#define LUMA_FP64_HIGH_BITS_OVERFLOW_WORKAROUND 1
`}}function b(e,t){if(Number(e.match(/^#version[ \t]+(\d+)/m)?.[1]||100)!==300)throw Error(`luma.gl v9 only supports GLSL 3.00 shader sources`);switch(t){case`vertex`:return e=w(e,S),e;case`fragment`:return e=w(e,C),e;default:throw Error(t)}}var x=[[/^(#version[ \t]+(100|300[ \t]+es))?[ \t]*\n/,`#version 300 es
`],[/\btexture(2D|2DProj|Cube)Lod(EXT)?\(/g,`textureLod(`],[/\btexture(2D|2DProj|Cube)(EXT)?\(/g,`texture(`]],S=[...x,[T(`attribute`),`in $1`],[T(`varying`),`out $1`]],C=[...x,[T(`varying`),`in $1`]];function w(e,t){for(let[n,r]of t)e=e.replace(n,r);return e}function T(e){return RegExp(`\\b${e}[ \\t]+(\\w+[ \\t]+\\w+(\\[\\w+\\])?;)`,`g`)}var E=`precision highp float;
`;function D(t){let{vs:n,fs:r}=t,i=e(t.modules||[]);return{vs:O(t.platformInfo,{...t,source:n,stage:`vertex`,modules:i}),fs:O(t.platformInfo,{...t,source:r,stage:`fragment`,modules:i}),getUniforms:s(i)}}function O(e,n){let{source:s,stage:_,language:v=`glsl`,modules:x,defines:S={},injectionTargets:C=[],inject:w={},pluginInjections:T={},pluginVertexInputs:D={},pluginInterStageVariables:O={},prologue:A=!0,log:j}=n;t(typeof s==`string`,`shader source must be a string`);let M=v===`glsl`?g(s).version:-1,N=e.shaderLanguageVersion,P=M===100?`#version 100`:`#version 300 es`,F=s.split(`
`).slice(1).join(`
`),I={};x.forEach(e=>{Object.assign(I,e.defines)}),Object.assign(I,S);let L=``;switch(v){case`wgsl`:break;case`glsl`:L=A?`\
${P}

// ----- PROLOGUE -------------------------
${`#define SHADER_TYPE_${_.toUpperCase()}`}

${y(e)}
${_===`fragment`?E:``}

// ----- APPLICATION DEFINES -------------------------

${k(I)}

`:`${P}
`;break}let R=f(C,n.pluginInjectionTargets,`glsl`),z={},B={},V={};l(T,z,B,V),l(Array.isArray(w)?m(w,`glsl`):{},z,B,V);let H=Array.isArray(w)?{}:w;for(let e in H){let t=typeof H[e]==`string`?{injection:H[e],order:0}:H[e],n=/^(v|f)s:(#)?([\w-]+)$/.exec(e);if(n){let r=n[2],i=n[3];r?i===`decl`?B[e]=[...B[e]||[],t]:V[e]=[...V[e]||[],t]:z[e]=[...z[e]||[],t]}else V[e]=[...V[e]||[],t]}if(_===`vertex`){let e=a(F,D);e&&(L+=`${e}\n`)}let U=c(F,_,O);U.declarations&&(L+=`${U.declarations}\n`),U.initialization&&(V[`vs:#main-start`]=V[`vs:#main-start`]||[],V[`vs:#main-start`].push({injection:U.initialization,order:-(2**53-1)}));for(let e of x){j&&p(e,F,j);let t=o(e,_,j);L+=t}return i(R,z,_),L+=`// ----- MAIN SHADER SOURCE -------------------------`,L+=d,L=r(L,_,B),L+=u(R[_],z),L+=F,L=r(L,_,V),v===`glsl`&&M!==N&&(L=b(L,_)),v===`glsl`&&h(L,_,j),L.trim()}function k(e={}){let t=``;for(let n in e){let r=e[n];(r||Number.isFinite(r))&&(t+=`#define ${n.toUpperCase()} ${e[n]}\n`)}return t}var A=class extends n{shaderLanguage=`glsl`;assembleGLSLShaderPair(e){let t=this._getModuleList(e.modules),n=[...this._injectionTargets,...e.injectionTargets||[]],r=this._transpileShader(e,t,e.vs,`vertex`),i=this._transpileShader(e,t,e.fs,`fragment`);return{...D({...e,vs:r.code,fs:e.fs==null?void 0:i.code,modules:r.modules,injectionTargets:n}),modules:t}}};export{A as t};