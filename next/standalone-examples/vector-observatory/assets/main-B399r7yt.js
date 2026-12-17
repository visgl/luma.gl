import{C as e,E as t,S as n,T as r,_ as i,a,b as o,c as s,d as c,f as l,g as u,h as d,i as f,l as p,n as m,o as h,p as g,r as _,s as v,t as y,u as b,v as x,w as S,x as C,y as w}from"./style-Cjrg_brk.js";import{T,_ as E,a as ee,f as D,h as O,m as k,n as A,o as j,p as M,v as N}from"./compute-pipeline-FpZVq056.js";import{_ as P,a as te,b as ne,c as F,d as I,g as re,h as ie,i as ae,l as L,m as oe,n as R,o as se,p as z,r as ce,s as le,t as ue,u as de,v as fe,x as B,y as pe}from"./wgsl-interface-scan-B5mRqWpI.js";function me(e,t={}){let n={...e},r=t.layout??`std140`,i={},a=0;for(let[e,t]of Object.entries(n))a=_e(i,e,t,a,r);return a=k(a,V(n,r)),{layout:r,byteLength:a*4,uniformTypes:n,fields:i}}function he(e,t){let n=ne(e),r=pe(n),i=/^mat(\d)x(\d)<.+>$/.exec(n);if(i){let e=Number(i[1]),a=Number(i[2]),o=ye(a,n,r.type,t),s=Se(o.size,o.alignment,t);return{alignment:o.alignment,size:e*s,components:e*a,columns:e,rows:a,columnStride:s,shaderType:n,type:r.type}}let a=/^vec(\d)<.+>$/.exec(n);return a?ye(Number(a[1]),n,r.type,t):{alignment:1,size:1,components:1,columns:1,rows:1,columnStride:1,shaderType:n,type:r.type}}function ge(e){return!!e&&typeof e==`object`&&!Array.isArray(e)}function _e(e,t,n,r,i){if(typeof n==`string`){let a=he(n,i),o=k(r,a.alignment);return e[t]={offset:o,...a},o+a.size}if(Array.isArray(n)){if(Array.isArray(n[0]))throw Error(`Nested arrays are not supported for ${t}`);let a=n[0],o=n[1],s=be(a,i),c=k(r,V(n,i));for(let n=0;n<o;n++)_e(e,`${t}[${n}]`,a,c+n*s,i);return c+s*o}if(ge(n)){let a=V(n,i),o=k(r,a);for(let[r,a]of Object.entries(n))o=_e(e,`${t}.${r}`,a,o,i);return k(o,a)}throw Error(`Unsupported CompositeShaderType for ${t}`)}function ve(e,t){if(typeof e==`string`)return he(e,t).size;if(Array.isArray(e)){let n=e[0],r=e[1];if(Array.isArray(n))throw Error(`Nested arrays are not supported`);return be(n,t)*r}let n=0;for(let r of Object.values(e)){let e=r;n=k(n,V(e,t)),n+=ve(e,t)}return k(n,V(e,t))}function V(e,t){if(typeof e==`string`)return he(e,t).alignment;if(Array.isArray(e)){let n=e[0],r=V(n,t);return Ce(t)?Math.max(r,4):r}let n=1;for(let r of Object.values(e)){let e=V(r,t);n=Math.max(n,e)}return we(t)?Math.max(n,4):n}function ye(e,t,n,r){return{alignment:e===2?2:4,size:e===3?3:e,components:e,columns:1,rows:e,columnStride:e===3?3:e,shaderType:t,type:n}}function be(e,t){return xe(ve(e,t),V(e,t),t)}function xe(e,t,n){return k(e,Ce(n)?4:t)}function Se(e,t,n){return n===`std140`?4:k(e,t)}function Ce(e){return e===`std140`||e===`wgsl-uniform`}function we(e){return e===`std140`||e===`wgsl-uniform`}var Te;function Ee(e){return(!Te||Te.byteLength<e)&&(Te=new ArrayBuffer(e)),Te}function De(e){return ArrayBuffer.isView(e)&&!(e instanceof DataView)}function Oe(e){return Array.isArray(e)?e.length===0||typeof e[0]==`number`:De(e)}var ke=class{layout;constructor(e){this.layout=e}has(e){return!!this.layout.fields[e]}get(e){let t=this.layout.fields[e];return t?{offset:t.offset,size:t.size}:void 0}getFlatUniformValues(e){let t={};for(let[n,r]of Object.entries(e)){let e=this.layout.uniformTypes[n];e?this._flattenCompositeValue(t,n,e,r):this.layout.fields[n]&&(t[n]=r)}return t}getData(e){let t=Ee(this.layout.byteLength);new Uint8Array(t,0,this.layout.byteLength).fill(0);let n={i32:new Int32Array(t),u32:new Uint32Array(t),f32:new Float32Array(t),f16:new Uint16Array(t)},r=this.getFlatUniformValues(e);for(let[e,t]of Object.entries(r))this._writeLeafValue(n,e,t);return new Uint8Array(t,0,this.layout.byteLength)}_flattenCompositeValue(e,t,n,r){if(r!==void 0){if(typeof n==`string`||this.layout.fields[t]){e[t]=r;return}if(Array.isArray(n)){let i=n[0],a=n[1];if(Array.isArray(i))throw Error(`Nested arrays are not supported for ${t}`);if(typeof i==`string`&&Oe(r)){this._flattenPackedArray(e,t,i,a,r);return}if(!Array.isArray(r)){T.warn(`Unsupported uniform array value for ${t}:`,r)();return}for(let n=0;n<Math.min(r.length,a);n++){let a=r[n];a!==void 0&&this._flattenCompositeValue(e,`${t}[${n}]`,i,a)}return}if(ge(n)&&Ae(r)){for(let[i,a]of Object.entries(r)){if(a===void 0)continue;let r=`${t}.${i}`;this._flattenCompositeValue(e,r,n[i],a)}return}T.warn(`Unsupported uniform value for ${t}:`,r)()}}_flattenPackedArray(e,t,n,r,i){let a=i,o=he(n,this.layout.layout).components;for(let n=0;n<r;n++){let r=n*o;if(r>=a.length)break;o===1?e[`${t}[${n}]`]=Number(a[r]):e[`${t}[${n}]`]=je(i,r,r+o)}}_writeLeafValue(e,t,n){let r=this.layout.fields[t];if(!r){T.warn(`Uniform ${t} not found in layout`)();return}let{type:i,components:a,columns:o,rows:s,offset:c,columnStride:l}=r,u=e[i];if(a===1){u[c]=Number(n);return}let d=n;if(o===1){for(let e=0;e<a;e++)u[c+e]=Number(d[e]??0);return}let f=0;for(let e=0;e<o;e++){let t=c+e*l;for(let e=0;e<s;e++)u[t+e]=Number(d[f++]??0)}}};function Ae(e){return!!e&&typeof e==`object`&&!Array.isArray(e)&&!ArrayBuffer.isView(e)}function je(e,t,n){return Array.prototype.slice.call(e,t,n)}var Me=128;function Ne(e,t,n=16){if(e===t)return!0;let r=e,i=t;if(!Oe(r)||!Oe(i)||r.length!==i.length)return!1;let a=Math.min(n,Me);if(r.length>a)return!1;for(let e=0;e<r.length;++e)if(i[e]!==r[e])return!1;return!0}function Pe(e){return Oe(e)?e.slice():e}var Fe=class{name;uniforms={};modifiedUniforms={};modified=!0;bindingLayout={};needsRedraw=`initialized`;constructor(e){if(this.name=e?.name||`unnamed`,e?.name&&e?.shaderLayout){let t=e?.shaderLayout.bindings?.find(t=>t.type===`uniform`&&t.name===e?.name);if(!t)throw Error(e?.name);let n=t;for(let e of n.uniforms||[])this.bindingLayout[e.name]=e}}setUniforms(e){for(let[t,n]of Object.entries(e))this._setUniform(t,n)&&!this.needsRedraw&&this.setNeedsRedraw(`${this.name}.${t}=${n}`)}setNeedsRedraw(e){this.needsRedraw=this.needsRedraw||e}getAllUniforms(){return this.modifiedUniforms={},this.needsRedraw=!1,this.uniforms||{}}_setUniform(e,t){return Ne(this.uniforms[e],t)?!1:(this.uniforms[e]=Pe(t),this.modifiedUniforms[e]=!0,this.modified=!0,!0)}},Ie=1024,Le=class extends E{device;uniformBlocks=new Map;shaderBlockLayouts=new Map;shaderBlockWriters=new Map;uniformBuffers=new Map;constructor(e,t,n={}){super(),this.device=e;for(let[n,r]of Object.entries(t)){let t=n,i=me(r.uniformTypes??{},{layout:r.layout??Re(e)}),a=new ke(i);this.shaderBlockLayouts.set(t,i),this.shaderBlockWriters.set(t,a);let o=new Fe({name:n});o.setUniforms(a.getFlatUniformValues(r.defaultUniforms||{})),this.uniformBlocks.set(t,o)}this._initializeOwner(n.owner)}setUniforms(e,t){for(let t in e){if(!Object.hasOwn(e,t))continue;let n=this.uniformBlocks.get(t),r=this.shaderBlockWriters.get(t),i=e[t];n&&r&&i&&!ze(n,r,i)&&n.setUniforms(r.getFlatUniformValues(i))}this.updateUniformBuffers(t)}getUniformBufferByteLength(e){let t=this.shaderBlockLayouts.get(e)?.byteLength||0;return Math.max(t,Ie)}getUniformBufferData(e){let t=this.uniformBlocks.get(e)?.getAllUniforms()||{};return this.shaderBlockWriters.get(e)?.getData(t)||new Uint8Array}createUniformBuffer(e,t){t&&this.setUniforms(t);let n=this._createBuffer(e);return n.write(this.getUniformBufferData(e)),n}getManagedUniformBuffer(e){let t=this.uniformBuffers.get(e);return t||(t=this._createBuffer(e)._initializeOwner(this),this.uniformBuffers.set(e,t)),t}_createBuffer(e){return this.device.createBuffer({usage:O.UNIFORM|O.COPY_DST,byteLength:this.getUniformBufferByteLength(e)})}updateUniformBuffers(e){let t=!1;for(let n of this.uniformBlocks.keys()){let r=this.updateUniformBuffer(n,e);t||=r}return t&&T.log(3,`UniformStore.updateUniformBuffers(): ${t}`)(),t}updateUniformBuffer(e,t){let n=this.uniformBlocks.get(e),r=this.uniformBuffers.get(e);if(!r||!n?.needsRedraw)return!1;let i=n.needsRedraw,a=this.getUniformBufferData(e);return t?this.device.writeBufferViaCommandEncoder(t,r,a):r.write(a),T.level>=4&&T.log(4,`Writing to uniform buffer ${String(e)}`,a,n.uniforms)(),i}};function Re(e){return e.type===`webgpu`?`wgsl-uniform`:`std140`}function ze(e,t,n){for(let r in n)if(!t.layout.fields[r]||!Ne(e.uniforms[r],n[r]))return!1;return!0}function Be(e,t){let n={},r=ie(e,t,{warnOnMissingBufferLayout:!0});for(let t of r){let r=Ve(e,t);n[t.attributeName]=r}return n}function Ve(e,t){let n=He(e,t.attributeName),r=B.getAttributeShaderTypeInfo(n.type),i=t.vertexFormat,a=D.getVertexFormatInfo(i);return{attributeName:t.attributeName,bufferName:t.bufferName,location:n.location,shaderType:n.type,primitiveType:r.primitiveType,shaderComponents:r.components,vertexFormat:i,bufferDataType:a.type,bufferComponents:a.components,normalized:a.normalized,integer:r.integer,stepMode:t.stepMode,byteOffset:t.byteOffset,byteStride:t.byteStride}}function He(e,t){let n=e.attributes.find(e=>e.name===t);return n||T.warn(`shader layout attribute "${t}" not present in shader`)(),n||null}function H(e,t){if(!e){let e=Error(t||`shaders: assertion failed.`);throw Error.captureStackTrace?.(e,H),e}}var Ue={number:{type:`number`,validate(e,t){return Number.isFinite(e)&&typeof t==`object`&&(t.max===void 0||e<=t.max)&&(t.min===void 0||e>=t.min)}},array:{type:`array`,validate(e,t){return Array.isArray(e)||ArrayBuffer.isView(e)}}};function We(e){let t={};for(let[n,r]of Object.entries(e))t[n]=Ge(r);return t}function Ge(e){let t=Ke(e);if(t!==`object`)return{value:e,...Ue[t],type:t};if(typeof e==`object`)return e?e.type===void 0?e.value===void 0?{type:`object`,value:e}:(t=Ke(e.value),{...e,...Ue[t],type:t}):{...e,...Ue[e.type],type:e.type}:{type:`object`,value:null};throw Error(`props`)}function Ke(e){return Array.isArray(e)||ArrayBuffer.isView(e)?`array`:typeof e}function qe(e){e.map(e=>Je(e))}function Je(e){if(e.instance)return;qe(e.dependencies||[]);let{propTypes:t={},deprecations:n=[]}=e,r={parsedDeprecations:Xe(n),normalizedInjections:{vertex:{},fragment:{}}};t&&(r.propValidators=We(t)),e.instance=r;let i={};t&&(i=Object.entries(t).reduce((e,[t,n])=>{let r=n?.value;return r&&(e[t]=r),e},{})),e.defaultUniforms={...e.defaultUniforms,...i}}function Ye(e,t,n){e.deprecations?.forEach(e=>{e.regex?.test(t)&&(e.deprecated?n.deprecated(e.old,e.new)():n.removed(e.old,e.new)())})}function Xe(e){return e.forEach(e=>{switch(e.type){case`function`:e.regex=RegExp(`\\b${e.old}\\(`);break;default:e.regex=RegExp(`${e.type} ${e.old};`)}}),e}function U(e){let t=new Set,n=new Set,r=[],i=new Map;function a(e){let t=i.get(e.name);if(t&&t!==e)throw Error(`Shader module name collision: Multiple different module objects share the name "${e.name}". Each module object must have a unique name.`);i.set(e.name,e)}function o(e,i){if(n.has(e)){let t=[...i,e.name].join(` -> `);throw Error(`Shader module dependency cycle detected: ${t}`)}if(t.has(e))return;if(`inject`in e&&e.inject!==void 0)throw Error(`Shader module "${e.name}" uses removed field "inject". Use ShaderPlugin.injections instead.`);a(e),n.add(e);let s=[...i,e.name];if(e.dependencies)for(let t of e.dependencies)o(t,s);n.delete(e),t.add(e),r.push(e)}for(let t of e)o(t,[]);let s=new Set;for(let e of r)e.implements!==void 0&&(H(!s.has(e.implements)),s.add(e.implements));return qe(r),r}var Ze=class{_shaderTranspilers=new Map;_injectionTargets=[];_defaultModules=[];addShaderTranspiler(e){this._shaderTranspilers.set(e.sourceLanguage,e)}removeShaderTranspiler(e){this._shaderTranspilers.delete(e)}_transpileShader(e,t,n,r){let i=e.sourceLanguage||this.shaderLanguage;if(i===this.shaderLanguage)return H(!U(t).some(e=>e.sourceLanguage&&e.sourceLanguage!==this.shaderLanguage)),{code:n||``,modules:t};let a=this._shaderTranspilers.get(i);H(a);let o=U(t);H(!o.some(e=>e.sourceLanguage&&e.sourceLanguage!==i&&e.sourceLanguage!==this.shaderLanguage));let s=o.filter(e=>e.sourceLanguage===i).map(e=>e.source||``).join(`
`),c={vertex:e.vertexEntryPoint,fragment:e.fragmentEntryPoint,compute:e.computeEntryPoint},l=n==null?{code:``}:a.transpile({source:[s,n].filter(Boolean).join(`
`),target:this.shaderLanguage,stage:r,entryPoints:c,platformInfo:e.platformInfo}),u=o.map(e=>({...e,dependencies:void 0,...e.sourceLanguage===i?{source:void 0,vs:void 0,fs:void 0}:{}}));return{...l,modules:u}}addDefaultModule(e){this._defaultModules.find(t=>t.name===(typeof e==`string`?e:e.name))||this._defaultModules.push(e)}removeDefaultModule(e){let t=typeof e==`string`?e:e.name;this._defaultModules=this._defaultModules.filter(e=>e.name!==t)}addShaderInjectionTarget(e){this._injectionTargets.push(e)}resetShaderInjectionTargets(){this._injectionTargets.length=0}_getModuleList(e=[]){let t=Array(this._defaultModules.length+e.length),n={},r=0;for(let e=0,i=this._defaultModules.length;e<i;++e){let i=this._defaultModules[e],a=i.name;t[r++]=i,n[a]=!0}for(let i=0,a=e.length;i<a;++i){let a=e[i],o=a.name;n[o]||(t[r++]=a,n[o]=!0)}return t.length=r,qe(t),t}},Qe={vertex:`#ifdef MODULE_LOGDEPTH
  logdepth_adjustPosition(gl_Position);
#endif
`,fragment:`#ifdef MODULE_MATERIAL
  fragColor = material_filterColor(fragColor);
#endif

#ifdef MODULE_LIGHTING
  fragColor = lighting_filterColor(fragColor);
#endif

#ifdef MODULE_FOG
  fragColor = fog_filterColor(fragColor);
#endif

#ifdef MODULE_PICKING
  fragColor = picking_filterHighlightColor(fragColor);
  fragColor = picking_filterPickingColor(fragColor);
#endif

#ifdef MODULE_LOGDEPTH
  logdepth_setFragDepth();
#endif
`},$e=/void\s+main\s*\([^)]*\)\s*\{\n?/,et=/}\n?[^{}]*$/,tt=[],nt=`__LUMA_INJECT_DECLARATIONS__`;function rt(e,t,n){let r={};for(let i of e){let e=i[t];if(e===void 0)continue;if(i.stage!==`vertex`&&i.stage!==`fragment`||i.target.includes(`:`))throw Error(`Shader injection targets require an explicit stage and unqualified target`);let a=`${i.stage===`vertex`?`vs`:`fs`}:${i.target}`;if(!/^(vs|fs):(?:#(?:decl|main-start|main-end)|[A-Za-z_][A-Za-z0-9_]*)$/.test(a))throw Error(`Shader injection target "${a}" must be a named shader injection target`);r[a]||=[],r[a].push({injection:e,order:i.order??0,...n?{pluginName:n}:{}})}return r}function it(e,t,n,r=!1,i=`glsl`,a={}){let o=t===`vertex`;for(let t in n){let r=n[t];r.sort((e,t)=>e.order-t.order),tt.length=r.length;for(let e=0,t=r.length;e<t;++e)tt[e]=r[e].injection;let s=`${tt.join(`
`)}\n`;switch(t){case`vs:#decl`:(i===`wgsl`||o)&&(e=e.replace(nt,s));break;case`vs:#main-start`:(i===`wgsl`||o)&&(e=i===`wgsl`?at(e,`vertex`,s,`start`,a.vertex):e.replace($e,e=>e+s));break;case`vs:#main-end`:(i===`wgsl`||o)&&(e=i===`wgsl`?at(e,`vertex`,s,`end`,a.vertex):e.replace(et,e=>s+e));break;case`fs:#decl`:(i===`wgsl`||!o)&&(e=e.replace(nt,s));break;case`fs:#main-start`:(i===`wgsl`||!o)&&(e=i===`wgsl`?at(e,`fragment`,s,`start`,a.fragment):e.replace($e,e=>e+s));break;case`fs:#main-end`:(i===`wgsl`||!o)&&(e=i===`wgsl`?at(e,`fragment`,s,`end`,a.fragment):e.replace(et,e=>s+e));break;default:e=e.replace(t,e=>e+s)}}return e=e.replace(nt,``),r&&(e=e.replace(/\}\s*$/,e=>e+Qe[t])),e}function at(e,t,n,r,i){let a=ot(e,t,i);if(!a)return e;if(r===`start`){let t=a.openBraceIndex+1;return`${e.slice(0,t)}\n${n}${e.slice(t)}`}return`${e.slice(0,a.closeBraceIndex)}${n}${e.slice(a.closeBraceIndex)}`}function ot(e,t,n){let r=t===`vertex`?`@vertex`:`@fragment`,i=e.indexOf(r);if(i<0)return null;let a=n?e.search(RegExp(`\\bfn\\s+${st(n)}\\s*\\(`)):e.indexOf(`fn`,i);if(a<0)return null;let o=e.indexOf(`{`,a);if(o<0)return null;let s=0;for(let t=o;t<e.length;t++){let n=e[t];if(n===`{`)s++;else if(n===`}`&&(s--,s===0))return{openBraceIndex:o,closeBraceIndex:t}}return null}function st(e){return e.replace(/[.*+?^${}()|[\]\\]/g,`\\$&`)}var ct=/^(?:uniform\s+)?(?:(?:lowp|mediump|highp)\s+)?[A-Za-z0-9_]+(?:<[^>]+>)?\s+([A-Za-z0-9_]+)(?:\s*\[[^\]]+\])?\s*;/,lt=/((?:layout\s*\([^)]*\)\s*)*)uniform\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{([\s\S]*?)\}\s*([A-Za-z_][A-Za-z0-9_]*)?\s*;/g;function ut(e){return`${e.name}Uniforms`}function dt(e,t){let n=t===`wgsl`?e.source:t===`vertex`?e.vs:e.fs;if(!n)return null;let r=ut(e);return gt(n,t===`wgsl`?`wgsl`:`glsl`,r)}function ft(e,t){let n=Object.keys(e.uniformTypes||{});if(!n.length)return null;let r=dt(e,t);return r?{moduleName:e.name,uniformBlockName:ut(e),stage:t,expectedUniformNames:n,actualUniformNames:r,matches:yt(n,r)}:null}function pt(e,t,n={}){let r=ft(e,t);if(!r||r.matches)return r;let i=bt(r);return n.log?.error?.(i,r)(),n.throwOnError!==!1&&H(!1,i),r}function mt(e){let t=[],n=xt(e);for(let e of n.matchAll(lt)){let n=e[1]?.trim()||null;t.push({blockName:e[2],body:e[3],instanceName:e[4]||null,layoutQualifier:n,hasLayoutQualifier:!!n,isStd140:!!(n&&/\blayout\s*\([^)]*\bstd140\b[^)]*\)/.exec(n))})}return t}function ht(e,t,n,r){let i=mt(e).filter(e=>!e.isStd140),a=new Set;for(let e of i){if(a.has(e.blockName))continue;a.add(e.blockName);let i=r?.label?`${r.label} `:``,o=e.hasLayoutQualifier?`declares ${St(e.layoutQualifier)} instead of layout(std140)`:`does not declare layout(std140)`,s=`${i}${t} shader uniform block ${e.blockName} ${o}. luma.gl host-side shader block packing assumes explicit layout(std140) for GLSL uniform blocks. Add \`layout(std140)\` to the block declaration.`;n?.warn?.(s,e)()}return i}function gt(e,t,n){let r=xt(e),i=t===`wgsl`?_t(r,n):vt(r,n);if(!i)return null;let a=[],o=t===`wgsl`?i.split(/;|,(?=\s*[A-Za-z0-9_]+\s*:)/):i.replace(/^\s*#.*$/gm,``).split(`;`);for(let e of o){let n=e.replace(/\s+/g,` `).trim(),r=t===`wgsl`?n.match(/^([A-Za-z0-9_]+)\s*:/):`${n};`.match(ct);r&&a.push(r[1])}return a}function _t(e,t){let n=RegExp(`\\bstruct\\s+${t}\\b`,`m`).exec(e);if(!n)return null;let r=e.indexOf(`{`,n.index);if(r<0)return null;let i=0;for(let t=r;t<e.length;t++){let n=e[t];if(n===`{`){i++;continue}if(n===`}`&&(i--,i===0))return e.slice(r+1,t)}return null}function vt(e,t){return mt(e).find(e=>e.blockName===t)?.body||null}function yt(e,t){if(e.length!==t.length)return!1;for(let n=0;n<e.length;n++)if(e[n]!==t[n])return!1;return!0}function bt(e){let{expectedUniformNames:t,actualUniformNames:n}=e,r=t.filter(e=>!n.includes(e)),i=n.filter(e=>!t.includes(e)),a=[`Expected ${t.length} fields, found ${n.length}.`],o=Ct(t,n);return o&&a.push(o),r.length&&a.push(`Missing from shader block (${r.length}): ${wt(r)}.`),i.length&&a.push(`Unexpected in shader block (${i.length}): ${wt(i)}.`),t.length<=12&&n.length<=12&&(r.length||i.length)&&(a.push(`Expected: ${t.join(`, `)}.`),a.push(`Actual: ${n.join(`, `)}.`)),`${e.moduleName}: ${e.stage} shader uniform block ${e.uniformBlockName} does not match module.uniformTypes. ${a.join(` `)}`}function xt(e){return e.replace(/\/\*[\s\S]*?\*\//g,``).replace(/\/\/.*$/gm,``)}function St(e){return e.replace(/\s+/g,` `).trim()}function Ct(e,t){let n=Math.min(e.length,t.length);for(let r=0;r<n;r++)if(e[r]!==t[r])return`First mismatch at field ${r+1}: expected ${e[r]}, found ${t[r]}.`;return e.length>t.length?`Shader block ends after field ${t.length}; expected next field ${e[t.length]}.`:t.length>e.length?`Shader block has extra field ${t.length}: ${t[e.length]}.`:null}function wt(e,t=8){if(e.length<=t)return e.join(`, `);let n=e.length-t;return`${e.slice(0,t).join(`, `)}, ... (${n} more)`}var Tt=`\n\n${nt}\n`;function Et(e){return function(t){let n={};for(let r of e){let e=r.getUniforms?.(t,n);Object.assign(n,e)}return n}}function Dt(e,t,n,r){for(let i in e){let a=/^(v|f)s:(#)?([\w-]+)$/.exec(i);if(a){let o=a[2],s=a[3],c=o?s===`decl`?n:r:t;c[i]=c[i]||[],c[i].push(...e[i])}else r[i]=r[i]||[],r[i].push(...e[i])}}function Ot(e,t,n){let r;switch(t){case`vertex`:r=e.vs||``;break;case`fragment`:r=e.fs||``;break;case`wgsl`:r=e.source||``;break;default:H(!1)}if(!e.name)throw Error(`Shader module must have a name`);pt(e,t,{log:n});let i=e.name.toUpperCase().replace(/[^0-9a-z]/gi,`_`),a=`\
// ----- MODULE ${e.name} ---------------

`;return t!==`wgsl`&&(a+=`#define MODULE_${i}\n`),a+=`${r}\n`,a}function kt(e){let t=!0,n=``,r=JSON.stringify(e,(e,r)=>(typeof r==`number`&&!Number.isFinite(r)&&(t=!1),typeof r==`string`&&(r.length>128||r===`@raw`)?(n+=r.length+`:`+r,`@raw`):r));return t?r+n:``}var At=class{byteLimit;entries=new Map;bytes=0;constructor(e=8*1024*1024){this.byteLimit=e}get(e){let t=this.entries.get(e);if(t)return this.entries.delete(e),this.entries.set(e,t),structuredClone(t.output)}put(e,t){let n=2*(e.length+t.source.length+JSON.stringify({...t,source:``}).length);if(!(n>this.byteLimit||this.entries.has(e))){this.entries.set(e,{output:structuredClone(t),bytes:n}),this.bytes+=n;for(let[e,t]of this.entries){if(this.bytes<=this.byteLimit)break;this.entries.delete(e),this.bytes-=t.bytes}}}},jt=[RegExp(`@binding\\(\\s*(\\d+)\\s*\\)\\s*@group\\(\\s*(\\d+)\\s*\\)\\s*${ce}\\s*:\\s*([^;]+);`,`g`),RegExp(`@group\\(\\s*(\\d+)\\s*\\)\\s*@binding\\(\\s*(\\d+)\\s*\\)\\s*${ce}\\s*:\\s*([^;]+);`,`g`)];function Mt(e,t=[]){let n=L(e),r=new Map;for(let e of t)r.set(Pt(e.name,e.group,e.location),e.moduleName);let i=[];for(let e of jt){e.lastIndex=0;let t;for(t=e.exec(n);t;){let a=e===jt[0],o=Number(t[a?1:2]),s=Number(t[a?2:1]),c=t[3]?.trim(),l=t[4],u=t[5].trim(),d=r.get(Pt(l,s,o));i.push(Nt({name:l,group:s,binding:o,owner:d?`module`:`application`,moduleName:d,accessDeclaration:c,resourceType:u})),t=e.exec(n)}}return i.sort((e,t)=>e.group===t.group?e.binding===t.binding?e.name.localeCompare(t.name):e.binding-t.binding:e.group-t.group)}function Nt(e){let t={name:e.name,group:e.group,binding:e.binding,owner:e.owner,kind:`unknown`,moduleName:e.moduleName,resourceType:e.resourceType};if(e.accessDeclaration){let n=e.accessDeclaration.split(`,`).map(e=>e.trim());if(n[0]===`uniform`)return{...t,kind:`uniform`,access:`uniform`};if(n[0]===`storage`){let e=n[1]||`read_write`;return{...t,kind:e===`read`?`read-only-storage`:`storage`,access:e}}}return e.resourceType===`sampler`||e.resourceType===`sampler_comparison`?{...t,kind:`sampler`,samplerKind:e.resourceType===`sampler_comparison`?`comparison`:`filtering`}:e.resourceType.startsWith(`texture_storage_`)?{...t,kind:`storage-texture`,access:Lt(e.resourceType),viewDimension:Ft(e.resourceType)}:e.resourceType.startsWith(`texture_`)?{...t,kind:`texture`,viewDimension:Ft(e.resourceType),sampleType:It(e.resourceType),multisampled:e.resourceType.startsWith(`texture_multisampled_`)}:t}function Pt(e,t,n){return`${t}:${n}:${e}`}function Ft(e){if(e.includes(`cube_array`))return`cube-array`;if(e.includes(`2d_array`))return`2d-array`;if(e.includes(`cube`))return`cube`;if(e.includes(`3d`))return`3d`;if(e.includes(`2d`))return`2d`;if(e.includes(`1d`))return`1d`}function It(e){if(e.startsWith(`texture_depth_`))return`depth`;if(e.includes(`<i32>`))return`sint`;if(e.includes(`<u32>`))return`uint`;if(e.includes(`<f32>`))return`float`}function Lt(e){return/,\s*([A-Za-z_][A-Za-z0-9_]*)\s*>$/.exec(e)?.[1]}function Rt(e,t=``){let n=new Map,r;for(let i of Object.keys(e.vertex)){let a=i.slice(3);e.fragment[`fs:${a}`]&&(r??=zt(e,t),n.set(a,{vertex:Vt(`_luma_vertex_target_${a}`,r),fragment:Vt(`_luma_fragment_target_${a}`,r)}))}return n}function zt(e,t){return qt(L(`${t}\n${Object.values(e).flatMap(e=>Object.entries(e).map(([e,t])=>`${e.slice(3)}\n${t.signature}\n${t.header||``}\n${t.footer||``}`)).join(`
`)}`))}function Bt(e,t,n=Rt(t)){if(!n.size)return e;let r=L(e),i=new Map,a=/((?:@\w+(?:\([^)]*\))?\s*)*)\bfn\s+([_\p{XID_Start}][\p{XID_Continue}]*)\s*\(/gu;for(let e=a.exec(r);e;e=a.exec(r)){let t=r.indexOf(`{`,a.lastIndex),n=t+1,o=1;for(;n<r.length&&o;n++)r[n]===`{`&&o++,r[n]===`}`&&o--;H(t>=0&&o===0);let s=e[2],c=e.index+e[0].lastIndexOf(s),l=Kt(r.slice(t+1,n-1)).map(e=>e.name);i.set(s,{name:s,start:e.index,end:n,nameStart:c,bodyStart:t,calls:l,stages:new Set,entryStage:/@vertex\b/.test(e[1])?`vertex`:/@fragment\b/.test(e[1])?`fragment`:void 0}),a.lastIndex=n}for(let e of i.values())e.calls=[...new Set(e.calls.filter(e=>i.has(e)||n.has(e)))];function o(e,t){let r=i.get(e);if(!(!r||r.stages.has(t))){r.stages.add(t);for(let e of r.calls)o(n.get(e)?.[t]||e,t)}}for(let e of i.values())e.entryStage&&o(e.name,e.entryStage);for(let e of[`vertex`,`fragment`])for(let r of Object.keys(t[e])){let t=r.slice(3);o(n.get(t)?.[e]||t,e)}let s=new Set,c=!0;for(;c;){c=!1;for(let e of i.values())!s.has(e.name)&&e.calls.some(e=>n.has(e)||s.has(e))&&(s.add(e.name),c=!0)}let l=new Map,u=qt(r);for(let e of s)i.get(e)?.stages.size===2&&l.set(e,{vertex:Vt(`_luma_vertex_helper_${e}`,u),fragment:Vt(`_luma_fragment_helper_${e}`,u)});function d(e,t){return n.get(e)?.[t]||l.get(e)?.[t]||e}for(let t of[...i.values()].reverse()){if(!s.has(t.name))continue;if(!t.stages.size)throw Error(`Cannot infer WGSL target stage in ${t.name}`);let n=[],i=t.start;for(let a of t.stages){let o=e.slice(i,t.end),s=Kt(r.slice(t.bodyStart+1,t.end-1));for(let e=s.length-1;e>=0;e--){let n=s[e],r=t.bodyStart+1+n.index-i,c=d(n.name,a);o=o.slice(0,r)+c+o.slice(r+n.name.length)}let c=t.nameStart-i;o=o.slice(0,c)+d(t.name,a)+o.slice(c+t.name.length),n.push(o)}e=e.slice(0,i)+n.join(`
`)+e.slice(t.end)}return e}function Vt(e,t){let n=e,r=0;for(;t.has(n);)n=`${e}_${++r}`;return t.add(n),n}var Ht=/[_\p{XID_Start}]/u,Ut=/\p{XID_Continue}/u,Wt=/[_\p{XID_Start}][\p{XID_Continue}]*/uy,Gt=/([_\p{XID_Start}][\p{XID_Continue}]*)(\s*\()?/gu;function Kt(e){let t=[];Gt.lastIndex=0;for(let n=Gt.exec(e);n;n=Gt.exec(e))n[2]!==void 0&&t.push({name:n[1],index:n.index});return t}function qt(e){let t=new Set;for(let n=e.indexOf(`_luma_`);n>=0;n=e.indexOf(`_luma_`,n+1))Jt(e,n)&&(Wt.lastIndex=n,t.add(Wt.exec(e)[0]));return t}function Jt(e,t){let n=t;for(;n>0;){let t=e.charCodeAt(n-1),r=n>1?e.charCodeAt(n-2):0,i=t>=56320&&t<=57343&&r>=55296&&r<=56319?2:1,a=e.slice(n-i,n);if(!Ut.test(a))return!0;if(Ht.test(a))return!1;n-=i}return!0}var W=`([a-zA-Z_][a-zA-Z0-9_]*)`,Yt=/^\s*\#\s*if\s+(.+?)\s*(?:\/\/.*)?$/,Xt=RegExp(`^\\s*\\#\\s*ifdef\\s*${W}\\s*$`),Zt=RegExp(`^\\s*\\#\\s*ifndef\\s*${W}\\s*(?:\\/\\/.*)?$`),Qt=/^\s*\#\s*else\s*(?:\/\/.*)?$/,$t=/^\s*\#\s*endif\s*$/,en=RegExp(`^\\s*\\#\\s*ifdef\\s*${W}\\s*(?:\\/\\/.*)?$`),tn=/^\s*\#\s*endif\s*(?:\/\/.*)?$/;function nn(e,t){if(!e.includes(`#`))return e;let n=e.split(`
`),r=[],i=[],a=!0;for(let e of n){if(!e.includes(`#`)){a&&r.push(e);continue}let n=e.match(Yt),o=e.match(en)||e.match(Xt),s=e.match(Zt),c=e.match(Qt),l=e.match(tn)||e.match($t);if(n){let e=rn(n[1],t?.defines||{}),r=a&&e;i.push({parentActive:a,branchTaken:e,active:r}),a=r}else if(o||s){let e=(o||s)?.[1],n=!!t?.defines?.[e],r=o?n:!n,c=a&&r;i.push({parentActive:a,branchTaken:r,active:c}),a=c}else if(c){let e=i[i.length-1];if(!e)throw Error(`Encountered #else without matching #if, #ifdef or #ifndef`);e.active=e.parentActive&&!e.branchTaken,e.branchTaken=!0,a=e.active}else l?(i.pop(),a=!i.length||i[i.length-1].active):a&&r.push(e)}if(i.length>0)throw Error(`Unterminated conditional block in shader source`);return r.join(`
`)}function rn(e,t){let n=e.trim();if(/^[+-]?\d+(?:\.\d+)?$/.test(n))return Number(n)!==0;if(n===`true`)return!0;if(n===`false`)return!1;let r=`(?:[A-Za-z_][A-Za-z0-9_]*|[+-]?\\d+(?:\\.\\d+)?)`,i=n.match(RegExp(`^(${r})\\s*(==|!=|<=|>=|<|>)\\s*(${r})$`));if(i){let e=e=>/^[A-Za-z_]/.test(e)?Number(t[e]??0):Number(e),n=e(i[1]),r=e(i[3]);switch(i[2]){case`==`:return n===r;case`!=`:return n!==r;case`<=`:return n<=r;case`>=`:return n>=r;case`<`:return n<r;case`>`:return n>r}}let a=n.match(RegExp(`^!\\s*${W}$`));if(a)return!t[a[1]];let o=n.match(RegExp(`^${W}$`));if(o)return!!t[o[1]];let s=n.match(RegExp(`^defined\\s*\\(\\s*${W}\\s*\\)$`));if(s)return t[s[1]]!==void 0;let c=n.match(RegExp(`^!\\s*defined\\s*\\(\\s*${W}\\s*\\)$`));if(c)return t[c[1]]===void 0;throw Error(`Unsupported #if expression "${e}"`)}function an(e,t){let n=[];for(let[r,i]of Object.entries(t))cn(e,r),n.push(`in ${sn(i)} ${r};`);return n.join(`
`)}function on(e,t,n){let r=Object.entries(n);if(r.length===0)return{source:e,declarations:``,initialization:``};let i=ln(e,t),a=e.slice(i.openParenthesis+1,i.closeParenthesis),o=un(e,a),s=new Set(o.locations),c=[],l=[],u=[];for(let[t,n]of r){if(o.names.has(t)||hn(e,t))throw Error(`ShaderPlugin vertex input "${t}" conflicts with an existing WGSL shader input or variable`);let r=gn(s);s.add(r);let i=`_luma_${t}`;c.push(`@location(${r}) ${i}: ${n}`),l.push(`var<private> ${t}: ${n};`),u.push(`${t} = ${i};`)}let d=a.trim()?`,
  `:`
  `,f=a.trim()?``:`
`,p=`${a}${d}${c.join(`,
  `)}${f}`;return{source:e.slice(0,i.openParenthesis+1)+p+e.slice(i.closeParenthesis),declarations:l.join(`
`),initialization:u.join(`
`)}}function sn(e){let{primitiveType:t,components:n}=B.getAttributeShaderTypeInfo(e),r=t===`i32`?`int`:t===`u32`?`uint`:`float`;return n===1?r:`${r===`int`?`i`:r===`uint`?`u`:``}vec${n}`}function cn(e,t){let n=yn(t);if(RegExp(`\\b(?:in|attribute)\\s+(?:(?:lowp|mediump|highp)\\s+)?[A-Za-z_][A-Za-z0-9_]*\\s+${n}\\s*(?:\\[|;)`).test(e))throw Error(`ShaderPlugin vertex input "${t}" conflicts with an existing GLSL input`)}function ln(e,t){let n=RegExp(`\\bfn\\s+${yn(t)}\\s*\\(`,`g`).exec(e);if(!n)throw Error(`ShaderPlugin vertex inputs require WGSL vertex entry point "${t}"`);let r=e.indexOf(`(`,n.index),i=_n(e,r,`(`,`)`);if(i<0)throw Error(`Unable to parse WGSL vertex entry point "${t}" parameters`);return{openParenthesis:r,closeParenthesis:i}}function un(e,t){let n=dn(t),r=new Set(fn(t)),i=pn(t);for(let t of i){let i=mn(e,t);if(i!==null){n.push(...dn(i));for(let e of fn(i))r.add(e)}}return{locations:n,names:r}}function dn(e){let t=[],n=/@location\s*\(\s*(\d+)\s*\)/g,r=n.exec(e);for(;r;)t.push(Number(r[1])),r=n.exec(e);return t}function fn(e){let t=[],n=/(?:^|,)\s*(?:@[A-Za-z_][\w]*(?:\([^)]*\))?\s*)*([A-Za-z_][\w]*)\s*:/gm,r=n.exec(e);for(;r;)t.push(r[1]),r=n.exec(e);return t}function pn(e){let t=[],n=/:\s*([A-Za-z_][\w]*)\b/g,r=n.exec(e);for(;r;)t.push(r[1]),r=n.exec(e);return t}function mn(e,t){let n=RegExp(`\\bstruct\\s+${yn(t)}\\s*\\{`,`g`).exec(e);if(!n)return null;let r=e.indexOf(`{`,n.index),i=_n(e,r,`{`,`}`);return i<0?null:e.slice(r+1,i)}function hn(e,t){let n=yn(t),r=RegExp(`\\b(?:var(?:<[^>]+>)?|let|const)\\s+${n}\\b`,`g`),i=r.exec(e);for(;i;){if(vn(e,i.index)===0)return!0;i=r.exec(e)}return!1}function gn(e){let t=0;for(;e.has(t);)t++;return t}function _n(e,t,n,r){let i=0,a=0,o=!1;for(let s=t;s<e.length;s++){let t=e[s],c=e[s+1];if(o){t===`
`&&(o=!1);continue}if(a>0){t===`/`&&c===`*`?(a++,s++):t===`*`&&c===`/`&&(a--,s++);continue}if(t===`/`&&c===`/`){o=!0,s++;continue}if(t===`/`&&c===`*`){a=1,s++;continue}if(t===n&&i++,t===r&&--i===0)return s}return-1}function vn(e,t){let n=0,r=0,i=!1;for(let a=0;a<t;a++){let t=e[a],o=e[a+1];if(i){t===`
`&&(i=!1);continue}if(r>0){t===`/`&&o===`*`?(r++,a++):t===`*`&&o===`/`&&(r--,a++);continue}t===`/`&&o===`/`?(i=!0,a++):t===`/`&&o===`*`?(r=1,a++):t===`{`?n++:t===`}`&&n--}return n}function yn(e){return e.replace(/[.*+?^${}()|[\]\\]/g,`\\$&`)}function bn(e,t,n){let r=[],i=[];for(let[a,o]of Object.entries(n)){Bn(e,a);let n=o.interpolation===`flat`?`flat `:``,s=t===`vertex`?`out`:`in`;r.push(`${n}${s} ${sn(o.type)} ${a};`),t===`vertex`&&i.push(`${a} = ${Rn(o.type)};`)}return{declarations:r.join(`
`),initialization:i.join(`
`)}}function xn(e,t,n,r){let i=Object.entries(r);if(i.length===0)return{source:e,declarations:``,vertexInitialization:``,fragmentInitialization:``};let a=e,o=Sn(a,t,`vertex`),s=Cn(a,o),c=Sn(a,n,`fragment`),l=wn(a,c),u=Tn(a,s),d=l?Tn(a,l.type):null,f=new Set([...Fn(o.parameters),...Fn(u.body),...Fn(c.parameters),...Fn(d?.body||``)]),p=new Set([...Pn(u.body),...Pn(d?.body||``),...Pn(c.parameters)]),m=[],h=[],g=[],_=[],v=[];for(let[e,t]of i){if(f.has(e)||In(a,e))throw Error(`ShaderPlugin varying "${e}" conflicts with existing WGSL stage I/O or a module variable`);let n=Ln(p);p.add(n);let r=t.interpolation===`flat`?` @interpolate(flat)`:``;if(m.push(`  @location(${n})${r} ${e}: ${t.type},`),g.push(`var<private> ${e}: ${t.type};`),_.push(`${e} = ${zn(t.type)};`),l)v.push(`${e} = ${l.name}.${e};`);else{let i=`_luma_${e}`;if(f.has(i))throw Error(`ShaderPlugin varying "${e}" conflicts with a generated fragment parameter`);h.push(`@location(${n})${r} ${i}: ${t.type}`),v.push(`${e} = ${i};`)}}Dn(a,s,o.openBrace,o.closeBrace),a=On(a,s,o,i.map(([e])=>e)),o=Sn(a,t,`vertex`),a=kn(a,o,i.map(([e])=>e));let y=(!l||s===l.type?[s]:[s,l.type]).map(e=>Tn(a,e).closeBrace).sort((e,t)=>t-e);for(let e of y)a=a.slice(0,e)+`${m.join(`
`)}\n`+a.slice(e);if(c=Sn(a,n,`fragment`),h.length){let e=c.parameters,t=L(e).trimEnd();if(t.trim()&&!t.endsWith(`,`)){let n=t.length;e=`${e.slice(0,n)},${e.slice(n)}`}a=a.slice(0,c.openParenthesis+1)+e+`
  `+h.join(`,
  `)+`
`+a.slice(c.closeParenthesis)}return{source:a,declarations:g.join(`
`),vertexInitialization:_.join(`
`),fragmentInitialization:v.join(`
`)}}function Sn(e,t,n){let r=RegExp(`\\bfn\\s+${G(t)}\\s*\\(`,`g`).exec(e);if(!r)throw Error(`ShaderPlugin interStageVariables require WGSL ${n} entry point "${t}"`);let i=e.indexOf(`(`,r.index),a=Vn(e,i,`(`,`)`),o=e.indexOf(`{`,a),s=Vn(e,o,`{`,`}`);if(a<0||o<0||s<0)throw Error(`Unable to parse WGSL ${n} entry point "${t}"`);return{openParenthesis:i,closeParenthesis:a,openBrace:o,closeBrace:s,parameters:e.slice(i+1,a)}}function Cn(e,t){let n=e.slice(t.closeParenthesis+1,t.openBrace),r=/->\s*([A-Za-z_][\w]*)\s*$/.exec(n.trim());if(!r||En(e,r[1])===null)throw Error(`ShaderPlugin interStageVariables require the WGSL vertex entry point to return a named struct`);return r[1]}function wn(e,t){let n=[];for(let r of Nn(L(t.parameters),`,`)){let t=/(?:@[A-Za-z_][\w]*(?:\([^)]*\))?\s*)*([A-Za-z_][\w]*)\s*:\s*([A-Za-z_][\w]*)\s*$/.exec(r.trim());t&&En(e,t[2])&&n.push({name:t[1],type:t[2]})}if(n.length>1)throw Error(`ShaderPlugin interStageVariables require exactly one named WGSL fragment input struct; found ${n.length}`);return n[0]||null}function Tn(e,t){let n=En(e,t);if(!n)throw Error(`Unable to find WGSL stage I/O struct "${t}"`);return n}function En(e,t){let n=RegExp(`\\bstruct\\s+${G(t)}\\s*\\{`,`g`).exec(e);if(!n)return null;let r=e.indexOf(`{`,n.index),i=Vn(e,r,`{`,`}`);return i<0?null:{openBrace:r,closeBrace:i,body:e.slice(r+1,i)}}function Dn(e,t,n,r){let i=RegExp(`\\b${G(t)}\\s*\\(`,`g`),a=i.exec(e);for(;a;){if(a.index<n||a.index>r)throw Error(`ShaderPlugin varying output struct "${t}" is constructed outside the selected vertex entry point`);a=i.exec(e)}}function On(e,t,n,r){let i=RegExp(`\\b${G(t)}\\s*\\(`,`g`),a=[],o=i.exec(e);for(;o;){if(o.index>n.openBrace&&o.index<n.closeBrace){let r=e.indexOf(`(`,o.index),i=Vn(e,r,`(`,`)`);if(i<0||i>n.closeBrace)throw Error(`Unable to parse WGSL output constructor "${t}"`);a.push({openParenthesis:r,closeParenthesis:i})}o=i.exec(e)}for(let t of a.sort((e,t)=>t.closeParenthesis-e.closeParenthesis)){let n=e.slice(t.openParenthesis+1,t.closeParenthesis).trim()?`, `:``;e=e.slice(0,t.closeParenthesis)+n+r.join(`, `)+e.slice(t.closeParenthesis)}return e}function kn(e,t,n){let r=An(e,t.openBrace+1,t.closeBrace);for(let t=r.length-1;t>=0;t--){let i=r[t],a=e.slice(i.expressionStart,i.semicolon).trim();if(!a)throw Error(`ShaderPlugin varying vertex entry point cannot use an empty return`);let o=`_luma_vertexOutput${t}`,s=`{\nvar ${o} = ${a};\n${n.map(e=>`${o}.${e} = ${e};`).join(`
`)}\nreturn ${o};\n}`;e=e.slice(0,i.start)+s+e.slice(i.semicolon+1)}return e}function An(e,t,n){let r=[],i=t;for(;i<n;)if(i=Mn(e,i,n),e.slice(i,i+6)===`return`&&!/[A-Za-z0-9_]/.test(e[i+6]||``)){let t=i+6,a=jn(e,t,n);if(a<0)throw Error(`Unable to parse WGSL return statement in selected vertex entry point`);r.push({start:i,expressionStart:t,semicolon:a}),i=a+1}else i++;return r}function jn(e,t,n){let r=0,i=0;for(let a=t;a<n;a++){let t=Mn(e,a,n);if(t!==a){a=t-1;continue}let o=e[a];if(o===`(`&&r++,o===`)`&&r--,o===`[`&&i++,o===`]`&&i--,o===`;`&&r===0&&i===0)return a}return-1}function Mn(e,t,n){let r=t;if(e[r]===`/`&&e[r+1]===`/`){let t=e.indexOf(`
`,r+2);return t<0||t>n?n:t+1}if(e[r]===`/`&&e[r+1]===`*`){let t=1;for(r+=2;r<n&&t>0;)e[r]===`/`&&e[r+1]===`*`?(t++,r+=2):e[r]===`*`&&e[r+1]===`/`?(t--,r+=2):r++}return r}function Nn(e,t){let n=[],r=0,i=0,a=0;for(let o=0;o<e.length;o++){let s=e[o];s===`(`&&i++,s===`)`&&i--,s===`<`&&a++,s===`>`&&a--,s===t&&i===0&&a===0&&(n.push(e.slice(r,o)),r=o+1)}return n.push(e.slice(r)),n}function Pn(e){let t=[],n=/@location\s*\(\s*(\d+)\s*\)/g,r=n.exec(e);for(;r;)t.push(Number(r[1])),r=n.exec(e);return t}function Fn(e){let t=[],n=/(?:^|,)\s*(?:@[A-Za-z_][\w]*(?:\([^)]*\))?\s*)*([A-Za-z_][\w]*)\s*:/gm,r=n.exec(e);for(;r;)t.push(r[1]),r=n.exec(e);return t}function In(e,t){let n=RegExp(`\\b(?:var(?:<[^>]+>)?|let|const)\\s+${G(t)}\\b`,`g`),r=n.exec(e);for(;r;){if(Hn(e,r.index)===0)return!0;r=n.exec(e)}return!1}function Ln(e){let t=0;for(;e.has(t);)t++;return t}function Rn(e){let{primitiveType:t,components:n}=B.getAttributeShaderTypeInfo(e),r=t===`u32`?`0u`:t===`i32`?`0`:`0.0`;return n===1?r:`${sn(e)}(${r})`}function zn(e){let{primitiveType:t,components:n}=B.getAttributeShaderTypeInfo(e),r=`${t}(0)`;return n===1?r:`${e}(${r})`}function Bn(e,t){if(RegExp(`\\b(?:flat\\s+|smooth\\s+)?(?:in|out|varying)\\s+(?:(?:lowp|mediump|highp)\\s+)?[A-Za-z_][A-Za-z0-9_]*\\s+${G(t)}\\s*(?:\\[|;)`).test(e))throw Error(`ShaderPlugin varying "${t}" conflicts with existing GLSL stage I/O`)}function Vn(e,t,n,r){let i=0,a=0,o=!1;for(let s=t;s<e.length;s++){let t=e[s],c=e[s+1];if(o){t===`
`&&(o=!1);continue}if(a>0){t===`/`&&c===`*`?(a++,s++):t===`*`&&c===`/`&&(a--,s++);continue}if(t===`/`&&c===`/`){o=!0,s++;continue}if(t===`/`&&c===`*`){a=1,s++;continue}if(t===n&&i++,t===r&&--i===0)return s}return-1}function Hn(e,t){let n=0;for(let r=0;r<t;r++){let i=Mn(e,r,t);if(i!==r){r=i-1;continue}e[r]===`{`&&n++,e[r]===`}`&&n--}return n}function G(e){return e.replace(/[.*+?^${}()|[\]\\]/g,`\\$&`)}function Un(e,t,n=`glsl`){let r=``;for(let i in e){let a=e[i],o=a.returnType||`void`,s=n===`wgsl`?`fn`:o,c=n===`wgsl`&&o!==`void`?` -> ${o}`:``;if(r+=`${s} ${a.signature}${c} {\n`,a.header&&(r+=`  ${a.header}`),t[i]){let e=t[i];e.sort((e,t)=>e.order-t.order);for(let t of e)r+=`  ${t.injection}\n`}a.footer&&(r+=`  ${a.footer}`),r+=`}
`}return r}function Wn(e,t=[],n=`glsl`){let r={vertex:{},fragment:{}};for(let t of e){let e=t[n];if(e){let n=t.stage===`vertex`?`vs`:`fs`;r[t.stage][`${n}:${t.name}`]={...e,signature:`${t.name}(${e.parameters})`}}}for(let e of t){let t=Wn([e],[],n);for(let e of[`vertex`,`fragment`])for(let[n,i]of Object.entries(t[e])){let t=r[e][n];if(t&&(t.signature!==i.signature||(t.returnType||`void`)!==(i.returnType||`void`)))throw Error(`Conflicting ShaderPlugin injection target ${n}`);r[e][n]=t||i}}return r}function Gn(e,t){return!!(t.startsWith(`vs:`)?e.vertex:e.fragment)[t]}function Kn(e,t,n){let r=n===`vertex`?`vs:`:n===`fragment`?`fs:`:null;for(let n in t)if(!(r&&!n.startsWith(r))&&!Gn(e,n)){let e=[...new Set(t[n].map(e=>e.pluginName).filter(Boolean))];throw Error(`Unknown shader injection target ${n}${e.length?` (plugins: ${e.join(`, `)})`:``}`)}}function qn(e){let t=U(e.modules||[]),{source:n,bindingAssignments:r}=Jn(e.platformInfo,{...e,source:e.source,stage:`vertex`,modules:t});return{source:n,getUniforms:Et(t),bindingAssignments:r}}function Jn(e,t){let{source:n,stage:r,modules:i,defines:a={},injectionTargets:o=[],inject:s={},pluginInjections:c={},pluginVertexInputs:l={},pluginInterStageVariables:u={},vertexEntryPoint:d=`vertexMain`,fragmentEntryPoint:f=`fragmentMain`,log:p}=t;H(typeof n==`string`,`shader source must be a string`);let m=on(nn(n,{defines:a}),d,l),h=xn(m.source,d,f,u),g=h.source,_=``,v=Wn(o,t.pluginInjectionTargets,`wgsl`),y={},b={},x={};Dt(c,y,b,x),Dt(Array.isArray(s)?rt(s,`wgsl`):{},y,b,x);let S=Array.isArray(s)?{}:s;for(let e in S){let t=typeof S[e]==`string`?{injection:S[e],order:0}:S[e],n=/^(v|f)s:(#)?([\w-]+)$/.exec(e);if(n){let r=n[2],i=n[3];r?i===`decl`?b[e]=[...b[e]||[],t]:x[e]=[...x[e]||[],t]:y[e]=[...y[e]||[],t]}else x[e]=[...x[e]||[],t]}Yn(m.declarations,m.initialization,b,x),Xn(h,b,x),Kn(v,y);let C=i.map(e=>({module:e,source:nn(Ot(e,`wgsl`,p),{defines:a})})),w=er(g),T=$n(w.source);ir(C,T);let E=[],ee=C.map(({module:e,source:t})=>{let n=tr(t,e,{usedBindingsByGroup:T});return E.push(...n.bindingAssignments),{module:e,source:n.source}});for(let{module:e,source:t}of ee)p&&Ye(e,g,p),_+=t;_+=Tt,_=it(_,r,Zn(b),!1,`wgsl`,{vertex:d,fragment:f});let D=Rt(v,[_,w.source,...Object.values(y).flat().map(e=>e.injection),...Object.values(x).flat().map(e=>e.injection)].join(`
`));return _+=Qn(v,y,D),_+=dr(E),_+=w.source,_=it(_,r,x,!1,`wgsl`,{vertex:d,fragment:f}),_=Bt(_,v,D),ur(_),{source:_,bindingAssignments:E}}function Yn(e,t,n,r){e&&(n[`vs:#decl`]=n[`vs:#decl`]||[],n[`vs:#decl`].push({injection:e,order:-(2**53-1)})),t&&(r[`vs:#main-start`]=r[`vs:#main-start`]||[],r[`vs:#main-start`].push({injection:t,order:-(2**53-1)}))}function Xn(e,t,n){e.declarations&&(t[`vs:#decl`]=t[`vs:#decl`]||[],t[`vs:#decl`].push({injection:e.declarations,order:-(2**53-1)})),e.vertexInitialization&&(n[`vs:#main-start`]=n[`vs:#main-start`]||[],n[`vs:#main-start`].push({injection:e.vertexInitialization,order:-(2**53-1)})),e.fragmentInitialization&&(n[`fs:#main-start`]=n[`fs:#main-start`]||[],n[`fs:#main-start`].push({injection:e.fragmentInitialization,order:-(2**53-1)}))}function Zn(e){let t=[...e[`vs:#decl`]||[],...e[`fs:#decl`]||[]];return t.length?{"vs:#decl":t}:{}}function Qn(e,t,n=Rt(e)){return[`vertex`,`fragment`].map(r=>Un(Object.fromEntries(Object.entries(e[r]).map(([e,t])=>{let i=e.slice(3),a=n.get(i)?.[r]||i;return[e,{...t,signature:a+t.signature.slice(i.length)}]})),t,`wgsl`)).join(``)}function $n(e){let t=new Map;for(let n of le(e,te)){let e=Number(n.bindingToken),r=Number(n.groupToken);ar(r,e,n.name),sr(t,r,e,`application binding "${n.name}"`)}return t}function er(e){let t=le(e,ae),n=new Map;for(let e of t){if(e.bindingToken===`auto`)continue;let t=Number(e.bindingToken),r=Number(e.groupToken);ar(r,t,e.name),sr(n,r,t,`application binding "${e.name}"`)}let r={sawSupportedBindingDeclaration:t.length>0},i=de(e,ae,e=>rr(e,n,r));if(F(e)&&!r.sawSupportedBindingDeclaration)throw Error(`Unsupported @binding(auto) declaration form in application WGSL. Use adjacent "@group(N)" and "@binding(auto)" decorators followed by a bindable "var" declaration.`);return{source:i}}function tr(e,t,n){let r=[],i={sawSupportedBindingDeclaration:le(e,R).length>0,nextHintedBindingLocation:typeof t.firstBindingSlot==`number`?t.firstBindingSlot:null},a=de(e,R,e=>nr(e,{module:t,context:n,bindingAssignments:r,relocationState:i}));if(F(e)&&!i.sawSupportedBindingDeclaration)throw Error(`Unsupported @binding(auto) declaration form in module "${t.name}". Use adjacent "@group(N)" and "@binding(auto)" decorators followed by a bindable "var" declaration.`);return{source:a,bindingAssignments:r}}function nr(e,t){let{module:n,context:r,bindingAssignments:i,relocationState:a}=t,{match:o,bindingToken:s,groupToken:c,name:l}=e,u=Number(c);if(s===`auto`){let e=cr(u,r.usedBindingsByGroup,a.nextHintedBindingLocation??void 0);return or(n.name,u,e,l),sr(r.usedBindingsByGroup,u,e,`module "${n.name}" binding "${l}"`),i.push({moduleName:n.name,name:l,group:u,location:e}),a.nextHintedBindingLocation!==null&&(a.nextHintedBindingLocation=e+1),o.replace(/@binding\(\s*auto\s*\)/,`@binding(${e})`)}let d=Number(s);return i.push({moduleName:n.name,name:l,group:u,location:d}),o}function rr(e,t,n){let{match:r,bindingToken:i,groupToken:a,name:o}=e,s=Number(a);if(i===`auto`){let e=lr(s,t);return ar(s,e,o),sr(t,s,e,`application binding "${o}"`),r.replace(/@binding\(\s*auto\s*\)/,`@binding(${e})`)}return n.sawSupportedBindingDeclaration=!0,r}function ir(e,t){for(let{module:n,source:r}of e)for(let e of le(r,R)){let r=Number(e.groupToken);if(e.bindingToken===`auto`)continue;let i=Number(e.bindingToken);or(n.name,r,i,e.name),sr(t,r,i,`module "${n.name}" binding "${e.name}"`)}}function ar(e,t,n){if(e===0&&t>=100)throw Error(`Application binding "${n}" in group 0 uses reserved binding ${t}. Application-owned explicit group-0 bindings must stay below 100.`)}function or(e,t,n,r){if(t===0&&n<100)throw Error(`Module "${e}" binding "${r}" in group 0 uses reserved application binding ${n}. Module-owned explicit group-0 bindings must be 100 or higher.`)}function sr(e,t,n,r){let i=e.get(t)||new Set;if(i.has(n))throw Error(`Duplicate WGSL binding assignment for ${r}: group ${t}, binding ${n}.`);i.add(n),e.set(t,i)}function cr(e,t,n){let r=t.get(e)||new Set,i=n??(e===0?100:r.size>0?Math.max(...r)+1:0);for(;r.has(i);)i++;return i}function lr(e,t){let n=t.get(e)||new Set,r=0;for(;n.has(r);)r++;return r}function ur(e){let t=se(e,R);if(!t)return;let n=fr(e,t.index);throw n?Error(`Unresolved @binding(auto) for module "${n}" binding "${t.name}" remained in assembled WGSL source.`):pr(e,t.index)?Error(`Unresolved @binding(auto) for application binding "${t.name}" remained in assembled WGSL source.`):Error(`Unresolved @binding(auto) remained in assembled WGSL source near "${mr(t.match)}".`)}function dr(e){if(e.length===0)return``;let t=`// ----- MODULE WGSL BINDING ASSIGNMENTS ---------------
`;for(let n of e)t+=`// ${n.moduleName}.${n.name} -> @group(${n.group}) @binding(${n.location})\n`;return t+=`
`,t}function fr(e,t){let n=/^\/\/ ----- MODULE ([^\n]+) ---------------$/gm,r,i;for(i=n.exec(e);i&&i.index<=t;)r=i[1],i=n.exec(e);return r}function pr(e,t){let n=e.indexOf(Tt);return n>=0?t>n:!0}function mr(e){return e.replace(/\s+/g,` `).trim()}var hr=class e extends Ze{_cache=new At;shaderLanguage=`wgsl`;assembleWGSLShader(t){let n=this._getModuleList(t.modules),r=[...this._injectionTargets,...t.injectionTargets||[]],i=this._transpileShader(t,n,t.source,t.shaderStage??(t.computeEntryPoint?`compute`:void 0)),a={vertex:i.entryPoints?.vertex??t.vertexEntryPoint,fragment:i.entryPoints?.fragment??t.fragmentEntryPoint,compute:i.entryPoints?.compute??t.computeEntryPoint},o=e.getShaderPreprocessorDefines(t,n),s=t.cacheWGSL!==!1&&t.platformInfo.shaderLanguage===`wgsl`&&!t.shaderStage&&!a.compute?U(i.modules||[]):void 0,c=s&&!s.some(e=>e.deprecations?.length)?kt([i.code,s.map(e=>[e.name,e.source,e.firstBindingSlot,e.uniformTypes]),o,r,t.pluginInjectionTargets,t.inject,t.pluginInjections,t.pluginVertexInputs,t.pluginInterStageVariables,a,t.scanVertexAttributes]):``,l=c&&this._cache.get(c);if(l&&s)return{...l,modules:n,entryPoints:a,getUniforms:Et(s)};let{source:u,getUniforms:d,bindingAssignments:f}=qn({...t,source:i.code,vertexEntryPoint:a.vertex,fragmentEntryPoint:a.fragment,defines:o,modules:i.modules,injectionTargets:r}),p=t.platformInfo.shaderLanguage===`wgsl`?nn(u,{defines:o}):u,m={source:p,bindingAssignments:f,bindingTable:Mt(p,f),shaderLayout:ue(p,{vertexEntryPoint:a.vertex,scanVertexAttributes:t.scanVertexAttributes})};return c&&this._cache.put(c,m),{...m,entryPoints:a,getUniforms:d,modules:n}}static getShaderPreprocessorDefines(t,n){return{...e.getPlatformPreprocessorDefines(t.platformInfo),...n.reduce((e,t)=>(Object.assign(e,t.defines),e),{}),...t.defines}}static getPlatformPreprocessorDefines(e){let t=e.limits||{};return{LUMA_SUPPORTS_VERTEX_STORAGE_BUFFERS:e.type===`webgpu`&&(t.maxStorageBuffersInVertexStage||0)>0,LUMA_FP32_TAN_PRECISION_WORKAROUND:e.type===`webgpu`&&e.gpu.toLowerCase()!==`nvidia`&&e.gpu.toLowerCase()!==`amd`,LUMA_FP64_INTEGER_ARITHMETIC:e.type===`webgpu`&&e.gpu.toLowerCase()===`apple`}}},gr={};function _r(e=`id`){return gr[e]=gr[e]||1,`${e}-${gr[e]++}`}var vr=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype),Symbol.toStringTag).get;function yr(e){return ArrayBuffer.isView(e)?vr.call(e):void 0}function br(e){let t=yr(e);return t!==void 0&&t!==`BigInt64Array`&&t!==`BigUint64Array`}var xr=0,Sr=class{constructor(e){this.userData={},this.id=e.id||`geometry-${++xr}`,this.topology=e.topology,this.attributes={};let t=e.indices?Cr(e.indices):void 0;for(let[n,r]of Object.entries(e.attributes||{})){let e=Cr(r);if((n===`POSITION`||n===`positions`)&&(e.size||=3),n===`indices`){if(t)throw Error(`Geometry has multiple index attributes`);t=e}else this.attributes[n]=e}if(t){if(!(t.value instanceof Uint16Array||t.value instanceof Uint32Array))throw Error(`Geometry indices must be a Uint16Array or Uint32Array`);t.size=1,this.indices=t,wr(t,this.attributes)}if(this.vertexCount=e.vertexCount??Tr(this.attributes,this.indices),!Number.isInteger(this.vertexCount)||this.vertexCount<0)throw Error(`Geometry vertexCount must be a non-negative integer`)}getVertexCount(){return this.vertexCount}getAttributes(){return this.indices?{indices:this.indices,...this.attributes}:this.attributes}};function Cr(e){let t=br(e)?{value:e}:{...e};if(!br(t.value))throw Error(`Geometry attributes must contain a typed-array value`);if(t.size!==void 0&&(!Number.isInteger(t.size)||t.size<1))throw Error(`Geometry attribute size must be a positive integer`);if(t.size&&t.value.length%t.size!==0)throw Error(`Geometry attribute length must be divisible by its size`);return t}function wr(e,t){let n=-1;for(let t of e.value)n=Math.max(n,Number(t));for(let[e,r]of Object.entries(t))if(!r.constant&&r.size){let t=r.value.length/r.size;if(n>=t)throw Error(`Geometry index ${n} exceeds ${e} vertex count ${t}`)}}function Tr(e,t){if(t)return t.value.length;let n=1/0;for(let t of Object.values(e))!t.constant&&t.size&&(n=Math.min(n,t.value.length/t.size));if(!Number.isFinite(n))throw Error(`Geometry has no countable attributes`);return n}var Er=class extends Sr{bufferLayout;constructor(e){let t={},n=new Map;for(let[r,i]of Object.entries(e.attributes)){let e=Dr(r),a=n.get(e);a&&delete t[a],n.set(e,r),t[r]=i}let r=e.indices,i=r instanceof Uint8Array?new Uint16Array(r):r&&!ArrayBuffer.isView(r)&&r.value instanceof Uint8Array?{...r,value:new Uint16Array(r.value)}:r;super({...e,attributes:t,indices:i});for(let[e,n]of Object.entries(t))!ArrayBuffer.isView(n)&&Object.isExtensible(n)&&e!==`indices`&&(Object.assign(n,this.attributes[e]),this.attributes[e]=n);this.bufferLayout=e.bufferLayout||Or(this.attributes)}};function Dr(e){switch(e){case`POSITION`:return`positions`;case`NORMAL`:return`normals`;case`TEXCOORD_0`:return`texCoords`;case`TEXCOORD_1`:return`texCoords1`;case`COLOR_0`:return`colors`;default:return e}}function Or(e){let t=[];for(let[n,r]of Object.entries(e)){if(!r)continue;let{value:e,size:i,normalized:a}=r;if(i===void 0)throw Error(`Attribute ${n} is missing a size`);t.push({name:Dr(n),format:D.getVertexFormatFromAttribute(e,i,a)})}return t}function kr(e,t={}){let n=t.bufferName||`geometry`;if(Ar(e,n))return e;let r=t.minAttributeAlignment||4,i=t.padThreeComponentVertexFormats?Nr(r,4):r,a=jr(e,t.attributes),o=[],s=0,c=1/0;for(let[e,n]of a){if(!n)continue;if(n.constant)throw Error(`Attribute ${e} is constant`);let{value:r,size:a,normalized:l}=n;if(!ArrayBuffer.isView(r))throw Error(`Attribute ${e} is missing typed array data`);if(a===void 0)throw Error(`Attribute ${e} is missing a size`);let u=D.getVertexFormatFromAttribute(r,a,l),d=D.getVertexFormatInfo(u),{byteLength:f}=d,p;if(t.padThreeComponentVertexFormats&&d.webglOnly){let e=M.getDataTypeInfo(d.type);u=D.makeVertexFormat(e.signedType,4,e.normalized),f=e.byteLength*4,p=e.normalized?2**(e.byteLength*8-Number(e.signed))-1:1}s=Nr(s,i),o.push({sourceName:e,attributeName:Dr(e),value:r,size:a,format:u,byteOffset:s,byteLength:f,wComponentValue:p}),s+=f;let m=r.length/a;if(!Number.isInteger(m))throw Error(`Attribute ${e} length is not divisible by size`);c=Math.min(c,m)}if(o.length===0||!Number.isFinite(c))throw Error(`Geometry ${e.id} has no interleavable attributes`);let l=Nr(s,i),u=new ArrayBuffer(c*l);for(let e of o)Mr(u,c,l,e);return new Er({id:e.id,topology:e.topology||`triangle-list`,vertexCount:e.vertexCount,indices:e.indices,attributes:{[n]:{value:new Uint8Array(u),size:l,byteStride:l}},bufferLayout:[{name:n,stepMode:`vertex`,byteStride:l,attributes:o.map(e=>({attribute:e.attributeName,format:e.format,byteOffset:e.byteOffset}))}]})}function Ar(e,t){if(e.bufferLayout?.length!==1)return!1;let n=e.bufferLayout[0];return n.name===t&&!!n.attributes?.length&&!!e.attributes[t]}function jr(e,t){let n=new Map,r=t||Object.keys(e.attributes);for(let t of r){let r=e.attributes[t];r&&n.set(Dr(t),[t,r])}return Array.from(n.values())}function Mr(e,t,n,r){let i=r.value.constructor,a=i.BYTES_PER_ELEMENT;if(r.byteOffset%a!==0||n%a!==0)throw Error(`Attribute ${r.sourceName} is not aligned to its component type`);let o=new i(e),s=r.value,c=r.byteOffset/a,l=n/a,{wComponentValue:u}=r;if(u!==void 0){for(let e=0;e<t;e++){let t=e*3,n=e*l+c;o[n]=s[t],o[n+1]=s[t+1],o[n+2]=s[t+2],o[n+3]=u}return}for(let e=0;e<t;e++){let t=e*r.size,n=e*l+c;for(let e=0;e<r.size;e++)o[n+e]=s[t+e]}}function Nr(e,t){return Math.ceil(e/t)*t}function Pr(e=[],t){let n={modules:[],injectionTargets:[],defines:{},injections:{},vertexInputs:{},interStageVariables:{}};for(let r of e)Ir(n,r,t);let{vertexInputs:r,interStageVariables:i}=n;for(let e of Object.keys(i))if(r[e])throw Error(`ShaderPlugin name "${e}" cannot be both a vertex input and a varying`);return n}function Fr(e=[],t=[],n={}){let r=[...e],i=new Map;for(let e of r){let t=i.get(e.name);t&&t!==e&&n.onConflict?.(e.name,t,e),t||i.set(e.name,e)}for(let e of t){let t=i.get(e.name);t&&t!==e&&n.onConflict?.(e.name,t,e),t||(r.push(e),i.set(e.name,e))}return r}function Ir(e,t,n){t.module&&e.modules.push(t.module),t.defines&&Object.assign(e.defines,t.defines);for(let[n,r]of Object.entries(t.vertexInputs||{})){Lr(n,`vertex input`);let t=e.vertexInputs[n];if(t&&t!==r)throw Error(`ShaderPlugin vertex input "${n}" has conflicting types "${t}" and "${r}"`);e.vertexInputs[n]=r}for(let[n,r]of Object.entries(t.interStageVariables||{})){Lr(n,`varying`);let t=Rr(n,r),i=e.interStageVariables[n];if(i&&(i.type!==t.type||i.interpolation!==t.interpolation))throw Error(`ShaderPlugin varying "${n}" has conflicting declarations "${i.type}/${i.interpolation}" and "${t.type}/${t.interpolation}"`);e.interStageVariables[n]=t}for(let r of t.injectionTargets||[]){let t=r[n];if(!t)continue;let i=`${r.stage===`vertex`?`vs`:`fs`}:${r.name}`;if(!/^(vs|fs):[A-Za-z_][A-Za-z0-9_]*$/.test(i))throw Error(`Invalid ShaderPlugin injection target ${i}`);let a=e.injectionTargets.find(e=>e.stage===r.stage&&e.name===r.name),o=a?.[n];if(o&&(o.parameters!==t.parameters||(o.returnType||`void`)!==(t.returnType||`void`)||o.header!==t.header||o.footer!==t.footer))throw Error(`Conflicting ShaderPlugin injection target ${i}`);a||e.injectionTargets.push({name:r.name,stage:r.stage,[n]:t})}let r=rt(Array.isArray(t.injections)?t.injections:Object.entries(t.injections||{}).flatMap(([e,t])=>{let r=zr(e,n);if(r===void 0)return[];let[i,...a]=r.split(`:`);if(i!==`vs`&&i!==`fs`)throw Error(`Invalid ShaderPlugin injection ${e}`);return[{stage:i===`vs`?`vertex`:`fragment`,target:a.join(`:`),[n]:t}]}),n,t.name);for(let[t,n]of Object.entries(r))e.injections[t]||=[],e.injections[t].push(...n)}function Lr(e,t){if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(e)||e.startsWith(`_luma_`))throw Error(`ShaderPlugin ${t} "${e}" must be a valid non-reserved identifier`)}function Rr(e,t){let{primitiveType:n}=B.getAttributeShaderTypeInfo(t.type),r=n===`i32`||n===`u32`,i=t.interpolation||(r?`flat`:`smooth`);if(r&&i===`smooth`)throw Error(`ShaderPlugin integer varying "${e}" must use flat interpolation`);return{type:t.type,interpolation:i}}function zr(e,t){let n=/^(glsl|wgsl):([\s\S]+)$/.exec(e);return n?n[1]===t?n[2]:void 0:e}function Br(e,t){return{name:Vr(e,t),language:`glsl`,version:Hr(e)}}function Vr(e,t=`unnamed`){let n=/#define[^\S\r\n]*SHADER_NAME[^\S\r\n]*([A-Za-z0-9_-]+)\s*/.exec(e);return n?n[1]:t}function Hr(e){let t=100,n=e.match(/[^\s]+/g);if(n&&n.length>=2&&n[0]===`#version`){let e=parseInt(n[1],10);Number.isFinite(e)&&(t=e)}if(t!==100&&t!==300)throw Error(`Invalid GLSL version ${t}`);return t}function Ur(e){switch(e?.gpu.toLowerCase()){case`apple`:return`#define APPLE_GPU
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
`}}function Wr(e,t){if(Number(e.match(/^#version[ \t]+(\d+)/m)?.[1]||100)!==300)throw Error(`luma.gl v9 only supports GLSL 3.00 shader sources`);switch(t){case`vertex`:return e=Jr(e,Kr),e;case`fragment`:return e=Jr(e,qr),e;default:throw Error(t)}}var Gr=[[/^(#version[ \t]+(100|300[ \t]+es))?[ \t]*\n/,`#version 300 es
`],[/\btexture(2D|2DProj|Cube)Lod(EXT)?\(/g,`textureLod(`],[/\btexture(2D|2DProj|Cube)(EXT)?\(/g,`texture(`]],Kr=[...Gr,[Yr(`attribute`),`in $1`],[Yr(`varying`),`out $1`]],qr=[...Gr,[Yr(`varying`),`in $1`]];function Jr(e,t){for(let[n,r]of t)e=e.replace(n,r);return e}function Yr(e){return RegExp(`\\b${e}[ \\t]+(\\w+[ \\t]+\\w+(\\[\\w+\\])?;)`,`g`)}var Xr=`precision highp float;
`;function Zr(e){let{vs:t,fs:n}=e,r=U(e.modules||[]);return{vs:Qr(e.platformInfo,{...e,source:t,stage:`vertex`,modules:r}),fs:Qr(e.platformInfo,{...e,source:n,stage:`fragment`,modules:r}),getUniforms:Et(r)}}function Qr(e,t){let{source:n,stage:r,language:i=`glsl`,modules:a,defines:o={},injectionTargets:s=[],inject:c={},pluginInjections:l={},pluginVertexInputs:u={},pluginInterStageVariables:d={},prologue:f=!0,log:p}=t;H(typeof n==`string`,`shader source must be a string`);let m=i===`glsl`?Br(n).version:-1,h=e.shaderLanguageVersion,g=m===100?`#version 100`:`#version 300 es`,_=n.split(`
`).slice(1).join(`
`),v={};a.forEach(e=>{Object.assign(v,e.defines)}),Object.assign(v,o);let y=``;switch(i){case`wgsl`:break;case`glsl`:y=f?`\
${g}

// ----- PROLOGUE -------------------------
${`#define SHADER_TYPE_${r.toUpperCase()}`}

${Ur(e)}
${r===`fragment`?Xr:``}

// ----- APPLICATION DEFINES -------------------------

${$r(v)}

`:`${g}
`;break}let b=Wn(s,t.pluginInjectionTargets,`glsl`),x={},S={},C={};Dt(l,x,S,C),Dt(Array.isArray(c)?rt(c,`glsl`):{},x,S,C);let w=Array.isArray(c)?{}:c;for(let e in w){let t=typeof w[e]==`string`?{injection:w[e],order:0}:w[e],n=/^(v|f)s:(#)?([\w-]+)$/.exec(e);if(n){let r=n[2],i=n[3];r?i===`decl`?S[e]=[...S[e]||[],t]:C[e]=[...C[e]||[],t]:x[e]=[...x[e]||[],t]}else C[e]=[...C[e]||[],t]}if(r===`vertex`){let e=an(_,u);e&&(y+=`${e}\n`)}let T=bn(_,r,d);T.declarations&&(y+=`${T.declarations}\n`),T.initialization&&(C[`vs:#main-start`]=C[`vs:#main-start`]||[],C[`vs:#main-start`].push({injection:T.initialization,order:-(2**53-1)}));for(let e of a){p&&Ye(e,_,p);let t=Ot(e,r,p);y+=t}return Kn(b,x,r),y+=`// ----- MAIN SHADER SOURCE -------------------------`,y+=Tt,y=it(y,r,S),y+=Un(b[r],x),y+=_,y=it(y,r,C),i===`glsl`&&m!==h&&(y=Wr(y,r)),i===`glsl`&&ht(y,r,p),y.trim()}function $r(e={}){let t=``;for(let n in e){let r=e[n];(r||Number.isFinite(r))&&(t+=`#define ${n.toUpperCase()} ${e[n]}\n`)}return t}var ei=class extends Ze{shaderLanguage=`glsl`;assembleGLSLShaderPair(e){let t=this._getModuleList(e.modules),n=[...this._injectionTargets,...e.injectionTargets||[]],r=this._transpileShader(e,t,e.vs,`vertex`),i=this._transpileShader(e,t,e.fs,`fragment`);return{...Zr({...e,vs:r.code,fs:e.fs==null?void 0:i.code,modules:r.modules,injectionTargets:n}),modules:t}}},ti={};function ni(e=`id`){return ti[e]=ti[e]||1,`${e}-${ti[e]++}`}var ri=O.DEBUG_DATA_MAX_LENGTH,K=class extends E{[n]=!0;device;id;ready;usage;props;isReady=!0;generation=0;updateTimestamp;debugData=new ArrayBuffer(0);_debugDataEnabled;_maxDebugDataByteLength;_buffer;get buffer(){return this._buffer}get byteLength(){return this._buffer.byteLength}get[Symbol.toStringTag](){return`DynamicBuffer`}toString(){return`DynamicBuffer:"${this.id}":${this.byteLength}B`}toJSON(){return this.toString()}constructor(e,t){super();let{debugData:n=!1,buffer:r,owner:i,...a}=t;if(r&&r.device!==e)throw Error(`DynamicBuffer adopted buffers must belong to the supplied device`);if(r&&(a.byteLength!==void 0||a.data!==void 0))throw Error(`DynamicBuffer cannot combine an adopted buffer with byteLength or data`);let o=t.id||r?.id||ni(`dynamic-buffer`),s={...a,id:o,usage:a.usage??r?.usage,indexType:a.indexType??r?.indexType};(s.usage||0)&O.INDEX&&!s.indexType&&(a.data instanceof Uint32Array?s.indexType=`uint32`:a.data instanceof Uint16Array?s.indexType=`uint16`:a.data instanceof Uint8Array&&(s.indexType=`uint8`)),delete s.data,delete s.byteOffset,this.device=e,this.id=o,this.props=s,this.usage=s.usage||0,this._debugDataEnabled=!!n,this._maxDebugDataByteLength=typeof n==`object`&&n.maxByteLength!==void 0?n.maxByteLength:ri,this._buffer=r??this.device.createBuffer({...a,id:o}),this.ready=Promise.resolve(this._buffer),this.updateTimestamp=this._buffer.updateTimestamp,this._resetDebugData(this._buffer.byteLength),a.data&&this._writeDebugData(a.data,a.byteOffset||0);try{this.adopt(this._buffer),i!==void 0&&this.transferOwnershipTo(i)}catch(e){throw r?.owner===this&&r.transferOwnershipTo(void 0),this.destroy(),e}}write(e,t=0){this._buffer.write(e,t),this._touch(),this._writeDebugData(e,t)}async mapAndWriteAsync(e,t=0,n=this.byteLength-t){let r=null;await this._buffer.mapAndWriteAsync(async(t,i)=>{await e(t,i),r=new Uint8Array(t.slice(0,n))},t,n),this._touch(),r&&this._writeDebugData(r,t)}async readAsync(e=0,t=this.byteLength-e){let n=await this._buffer.readAsync(e,t);return this._writeDebugData(n,e)&&this._touch(),n}async mapAndReadAsync(e,t=0,n=this.byteLength-t){let r=null,i=await this._buffer.mapAndReadAsync(async(t,n)=>(r=new Uint8Array(t.slice(0)),await e(t,n)),t,n);return r&&this._writeDebugData(r,t)&&this._touch(),i}resize(e){N(!this.destroyed);let{byteLength:t,preserveData:n=!1}=e;if(t===this.byteLength)return!1;let r=Math.min(e.copyByteLength??Math.min(this.byteLength,t),this.byteLength,t),i=this._buffer,a=this.debugData.slice(0),{data:o,byteOffset:s,...c}=this.props,l=this.device.createBuffer({...c,byteLength:t});try{this.takeOwnershipOf(l),n&&r>0&&this._copyBufferContents(i,l,r)}catch(e){throw l.destroy(),e}return this._buffer=l,this._resetDebugData(t),n&&a.byteLength>0&&this._writeDebugData(a,0),this.destroyResourceIfOwned(i),this.generation++,this._touch(),!0}ensureSize(e,t){return e<=this.byteLength?!1:this.resize({byteLength:e,preserveData:t?.preserveData})}getBinding(e){return e?.offset===void 0&&e?.size===void 0?this._buffer:{buffer:this._buffer,offset:e?.offset,size:e?.size}}onDestroy(){this.debugData=new ArrayBuffer(0)}_copyBufferContents(e,t,n){let r=this.device.type===`webgpu`?Math.ceil(n/4)*4:n,i=this.device.createCommandEncoder();i.copyBufferToBuffer({sourceBuffer:e,destinationBuffer:t,size:r}),this.device.submit(i.finish())}_touch(){this.updateTimestamp=this.device.incrementTimestamp()}_resetDebugData(e){if(!this._debugDataEnabled){this.debugData=new ArrayBuffer(0);return}this.debugData=new ArrayBuffer(Math.min(e,this._maxDebugDataByteLength))}_writeDebugData(e,t){if(!this._debugDataEnabled||this.debugData.byteLength===0||t>=this.debugData.byteLength)return!1;let n=ArrayBuffer.isView(e)?new Uint8Array(e.buffer,e.byteOffset,e.byteLength):new Uint8Array(e),r=new Uint8Array(this.debugData),i=Math.min(n.byteLength,r.byteLength-t);return r.set(n.subarray(0,i),t),i>0}};function ii(e){return typeof e==`object`&&!!e&&`buffer`in e}function ai(e){return e instanceof K?e.buffer:e}function oi(e){return{buffer:ai(e.buffer),offset:e.offset,size:e.size}}function si(){var e=typeof SuppressedError==`function`?SuppressedError:function(e,t){var n=Error();return n.name=`SuppressedError`,n.error=e,n.suppressed=t,n},t={},n=[];function r(e,t){if(t!=null){if(Object(t)!==t)throw TypeError(`using declarations can only be used with objects, functions, null, or undefined.`);if(e)var r=t[Symbol.asyncDispose||Symbol.for(`Symbol.asyncDispose`)];if(r===void 0&&(r=t[Symbol.dispose||Symbol.for(`Symbol.dispose`)],e))var i=r;if(typeof r!=`function`)throw TypeError(`Object is not disposable.`);i&&(r=function(){try{i.call(t)}catch(e){return Promise.reject(e)}}),n.push({v:t,d:r,a:e})}else e&&n.push({d:t,a:e});return t}return{e:t,u:r.bind(null,!1),a:r.bind(null,!0),d:function(){var r,i=this.e,a=0;function o(){for(;r=n.pop();)try{if(!r.a&&a===1)return a=0,n.push(r),Promise.resolve().then(o);if(r.d){var e=r.d.call(r.v);if(r.a)return a|=2,Promise.resolve(e).then(o,s)}else a|=1}catch(e){return s(e)}if(a===1)return i===t?Promise.resolve():Promise.reject(i);if(i!==t)throw i}function s(n){return i=i===t?n:new e(n,i),o()}return o()}}}function ci(e){return{type:e.type,shaderLanguage:e.info.shadingLanguage,shaderLanguageVersion:e.info.shadingLanguageVersion,gpu:e.info.gpu,limits:e.limits,features:e.features}}function li(e){return typeof e==`object`&&!!e&&`resolveTextureBinding`in e&&typeof e.resolveTextureBinding==`function`}function ui(e){return e?.type===`texture`||e?.type===`external-texture`}function di(e,t,n){let r=re(e,t,{ignoreWarnings:!0});return ui(r)?r:e.bindings.length===0&&n?.fallbackGroup!==void 0?{type:`texture`,name:t,group:n.fallbackGroup,location:0}:null}var fi=class extends E{device;buffer;byteOffset=0;constructor(e,t){super(t),this.device=e}prepare(e){if(!this.buffer||this.buffer.byteLength<e){let t=Math.max(1024,(this.buffer?.byteLength??0)*2,e),n=this.adopt(this.device.createBuffer({id:`batch-uniforms`,byteLength:t,usage:O.UNIFORM|O.COPY_DST}));this.buffer&&this.destroyResourceIfOwned(this.buffer),this.buffer=n}this.byteOffset=0}getAlignedByteLength(e){let t=this.device.limits.minUniformBufferOffsetAlignment||1;return Math.ceil(e/t)*t}write(e){N(this.buffer&&this.byteOffset+e.byteLength<=this.buffer.byteLength);let t={buffer:this.buffer,offset:this.byteOffset,size:e.byteLength};return this.buffer.write(e,t.offset),this.byteOffset+=this.getAlignedByteLength(e.byteLength),t}onDestroy(){this.buffer=void 0,this.byteOffset=0}};function pi(e,t){let n={},r=`Values`;if(e.attributes.length===0&&!e.varyings?.length)return{"No attributes or varyings":{[r]:`N/A`}};for(let t of e.attributes)if(t){let e=`${t.location} ${t.name}: ${t.type}`;n[`in ${e}`]={[r]:t.stepMode||`vertex`}}for(let t of e.varyings||[]){let e=`${t.location} ${t.name}`;n[`out ${e}`]={[r]:JSON.stringify(t)}}return n}var mi=`__debugFramebufferState`,hi=8;function gi(e,t,n){if(e.device.type!==`webgl`)return;let r=yi(e.device);if(!r.flushing){if(xi(e)){_i(e,n,r);return}t&&bi(t)&&t.handle!==null&&(r.queuedFramebuffers.includes(t)||r.queuedFramebuffers.push(t))}}function _i(e,t,n){if(n.queuedFramebuffers.length===0)return;let{gl:r}=e.device,i=r.getParameter(r.READ_FRAMEBUFFER_BINDING),a=r.getParameter(r.DRAW_FRAMEBUFFER_BINDING),[o,s]=e.device.getDefaultCanvasContext().getDrawingBufferSize(),c=Si(t.top,hi),l=Si(t.left,hi);n.flushing=!0;try{for(let e of n.queuedFramebuffers){let[n,i,a,u,d]=vi({framebuffer:e,targetWidth:o,targetHeight:s,topPx:c,leftPx:l,minimap:t.minimap});r.bindFramebuffer(r.READ_FRAMEBUFFER,e.handle),r.bindFramebuffer(r.DRAW_FRAMEBUFFER,null),r.blitFramebuffer(0,0,e.width,e.height,n,i,a,u,r.COLOR_BUFFER_BIT,r.NEAREST),c+=d+hi}}finally{r.bindFramebuffer(r.READ_FRAMEBUFFER,i),r.bindFramebuffer(r.DRAW_FRAMEBUFFER,a),n.flushing=!1}}function vi(e){let{framebuffer:t,targetWidth:n,targetHeight:r,topPx:i,leftPx:a,minimap:o}=e,s=o?Math.max(Math.floor(n/4),1):n,c=o?Math.max(Math.floor(r/4),1):r,l=Math.min(s/t.width,c/t.height),u=Math.max(Math.floor(t.width*l),1),d=Math.max(Math.floor(t.height*l),1),f=a,p=Math.max(r-i-d,0);return[f,p,f+u,p+d,d]}function yi(e){return e.userData[mi]||={flushing:!1,queuedFramebuffers:[]},e.userData[mi]}function bi(e){return`colorAttachments`in e}function xi(e){let t=e.props.framebuffer;return!t||t.handle===null}function Si(e,t){if(!e)return t;let n=Number.parseInt(e,10);return Number.isFinite(n)?n:t}function Ci(e,t,n){if(e===t)return!0;if(!n||!e||!t)return!1;if(Array.isArray(e)){if(!Array.isArray(t)||e.length!==t.length)return!1;for(let r=0;r<e.length;r++)if(!Ci(e[r],t[r],n-1))return!1;return!0}if(Array.isArray(t))return!1;if(typeof e==`object`&&typeof t==`object`){let r=e,i=t,a=Object.keys(e),o=Object.keys(t);if(a.length!==o.length)return!1;for(let e of a)if(!t.hasOwnProperty(e)||!Ci(r[e],i[e],n-1))return!1;return!0}return!1}var wi=class{bufferLayouts;constructor(e){this.bufferLayouts=e}getBufferLayout(e){return this.bufferLayouts.find(t=>t.name===e)||null}getAttributeNamesForBuffer(e){return I(e)}mergeBufferLayouts(e,t){let n=[...e];for(let e of t){let t=n.findIndex(t=>t.name===e.name);t<0?n.push(e):n[t]=e}return n}};function Ti(e,t){let n=oe(e),r=t.slice();return r.sort((e,t)=>z(I(e).map(e=>n[e]))-z(I(t).map(e=>n[e]))),r}function Ei(e,t){if(!e||!t.some(e=>e.bindingLayout?.length))return e;let n={...e,bindings:e.bindings.map(e=>({...e}))};`attributes`in(e||{})&&(n.attributes=e?.attributes||[]);for(let e of t)for(let t of e.bindingLayout||[])for(let e of ji(t.name)){let r=n.bindings.find(t=>t.name===e);r?.group===0&&(r.group=t.group),r&&t.visibility!==void 0&&(r.visibility=t.visibility),r?.type===`texture`&&t.sampleType!==void 0&&(r.sampleType=t.sampleType)}return n}function Di(e,t,n=[]){return e?t?{...e,attributes:e.attributes.length?Pi(e.attributes,t.attributes.filter(e=>n.includes(e.name))):t.attributes,bindings:Ni(e.bindings,t.bindings)}:e:t}function Oi(e){return!!(e.uniformTypes&&!Mi(e.uniformTypes))}function ki(e){let t=[];for(let n of e){let e=ut(n),r=new Set([n.vs,n.fs].flatMap(e=>e?mt(e).filter(e=>e.isStd140).map(e=>e.blockName):[])),i=r.has(e)?e:r.size===1?r.values().next().value:void 0;Oi(n)&&i&&t.push({name:i,uniformTypes:n.uniformTypes})}return t}function Ai(e,t){let n=[],r=new Set;for(let i of[...e||[],...t||[]])r.has(i.name)||(r.add(i.name),n.push(i));return n}function ji(e){let t=new Set([e,`${e}Uniforms`]);return e.endsWith(`Uniforms`)||t.add(`${e}Sampler`),[...t]}function Mi(e){for(let t in e)return!1;return!0}function Ni(e,t){let n=e.map(e=>({...e})),r=new Set(e.map(e=>e.name)),i=new Set(e.map(e=>`${e.group}:${e.location}`));for(let e of t){let t=`${e.group}:${e.location}`;!r.has(e.name)&&!i.has(t)&&n.push({...e})}return n}function Pi(e,t){let n=e.map(e=>({...e})),r=new Map(e.map(e=>[e.name,e])),i=new Map(e.map(e=>[e.location,e]));for(let e of t){let t=r.get(e.name);if(t){if(t.type!==e.type||t.location!==e.location)throw Error(`Shader attribute "${e.name}" conflicts with its inferred type or location`);continue}let a=i.get(e.location);if(a)throw Error(`Shader attributes "${a.name}" and "${e.name}" both use location ${e.location}`);n.push({...e})}return n}function Fi(e,t,n){for(let[r,i]of Object.entries(t)){if(!i)continue;if(!i.format)throw Error(`${e} GPUVector "${r}" requires a format`);let t=n.find(e=>e.name===r);if(!t)throw Error(`${e} GPUVector "${r}" requires a Model buffer layout`);let a=t.attributes??[];if(a.length>1)throw Error(`${e} GPUVector "${r}" does not support interleaved layouts`);let o=a[0],s=t.format??o?.format,c=Li(e,r,i.format),l=t.byteStride??c.byteLength;if(s!==i.format||l!==i.byteStride||i.rowByteLength!==c.byteLength)throw Error(`${e} GPUVector "${r}" must match its Model buffer layout`)}}function Ii(e,t){let n=Object.entries(t).filter(e=>e[1]!==void 0);if(n.length===0)return[];let[r,i]=n[0];for(let[t,a]of n){if(!a.format)throw Error(`${e} GPUVector "${t}" requires a format`);if(Li(e,t,a.format),a.length!==i.length)throw Error(`${e} GPUVector "${t}" rows must match "${r}" rows`);if(a.data.length!==i.data.length)throw Error(`${e} GPUVector chunk counts must align`)}let a=0;return i.data.map((t,r)=>{let i={};for(let[a,o]of n){let n=o.data[r];if(!n||n.length!==t.length)throw Error(`${e} GPUVector chunk ${r} row counts must align`);if(n.format!==o.format||n.byteStride!==o.byteStride||n.rowByteLength!==o.rowByteLength)throw Error(`${e} GPUVector "${a}" chunk layout must be stable`);i[a]=n}let o={batchIndex:r,rowIndexOffset:a,rowCount:t.length,data:i};return a+=t.length,o})}function Li(e,t,n){if(n.includes(`<`))throw Error(`${e} GPUVector "${t}" requires a fixed-width scalar format`);return D.getVertexFormatInfo(n)}function Ri(e){let t;for(let n of Object.values(e)){if(!n||`isConstant`in n)continue;let e=0;for(let t of n.data)e+=t.length;if(N(e===n.length),t){N(n.length===t.length&&n.data.length===t.data.length);for(let e=0;e<n.data.length;e++)N(n.data[e].length===t.data[e].length)}else t=n}}function zi(e,t,n,r,i,a){let o=t.inputs,s=n.inputs,c=t.sourceLayouts,l=n.sourceLayouts,u=t.layouts,d=n.layouts,f=n.stepMode,p=t.batchCount,m=n.batchCount,h=Array.from({length:p},(e,n)=>t.getBatch(n)),g=Array.from({length:m},(e,t)=>n.getBatch(t)),_=Bi(h),v=Bi(g),y=e.vertexCount,b=e.instanceCount,x=!0;try{let o=e.isInstanced&&n.vertexCount===void 0,s=o?p*m:Math.max(p,m);if(p===0||m===0)return!0;for(let c=0;c<s;c++){let s=o?Math.floor(c/m):Math.min(c,p-1),l=o?c%m:Math.min(c,m-1);t.setInputs(h[s],u,`vertex`),n.setInputs(g[l],d,f),r();let S=t.rowCount===void 0?n.vertexCount===void 0?0:v[l]:_[s];a===`vertex`&&e.setVertexCount(Math.max(0,Math.min(t.rowCount??n.vertexCount??y,y-S))),a===`instance`&&n.instanceCount!==void 0&&e.setInstanceCount(Math.max(0,Math.min(n.instanceCount,b-v[l]))),!(!e.indexBuffer&&e.vertexCount===0||e.isInstanced&&e.instanceCount===0)&&(x=i()&&x)}}finally{t.setInputs(o,c,`vertex`),n.setInputs(s,l,f),r(),e.setVertexCount(y),e.setInstanceCount(b)}return x}function Bi(e){let t=0;return e.map(e=>{let n=t;for(let n of Object.values(e))if(n&&`data`in n){t+=n.length;break}return n})}var Vi=class{attributes={};attributeChunks={};bindings={};attributeSources;bindingSources;constructor(e){this.attributeSources=Object.entries(e.attributes??{}),this.bindingSources=Object.entries(e.bindings??{})}updateAttributes(e){let t;for(let[n,r]of this.attributeSources){let i=typeof r==`function`?r():r;N(!i.destroyed);let a=this.attributeChunks[n],o=this.attributes[n]!==i||a?.length!==i.data.length;for(let t=0;t<i.data.length;t++){let n=i.data[t];o||=a?.[t]!==n;let r=n.buffer instanceof O?n.buffer:n.buffer.buffer;N(!n.destroyed&&!r.destroyed&&r.device===e.device&&r.usage&O.VERTEX)}o&&(t??={...this.attributes},t[n]=i)}if(t){e.setAttributeVectors(t),this.attributes=t;for(let[e,n]of Object.entries(t))this.attributeChunks[e]=n.data.slice()}}updateBindings(e){for(let[t,n]of this.bindingSources){let r=typeof n==`function`?n():n;N(!r.destroyed),`data`in r&&N(r.data.length===1);let i=`data`in r?r.data[0]:r;if(N(!i.destroyed),this.bindings[t]!==i){let n=e.pipeline.shaderLayout.bindings?.find(e=>e.name===t);N(n),e.setBindings({[t]:Hi(e.device,i,n)}),this.bindings[t]=i}}}};function Hi(e,t,n){let{type:r}=n,i=r===`texture`||r===`storage`&&`format`in n;if(t instanceof j||t instanceof ee){let n=t instanceof j?t:t.texture;return N(i),N(n.device===e&&!n.destroyed),N(n.props.usage&(r===`texture`?j.SAMPLE:j.STORAGE)),t instanceof j?t.view:t}let a=t,{buffer:o,byteOffset:s,length:c,byteStride:l,rowByteLength:u}=a,d=o instanceof O?o:o.buffer,f=c*l;N(!a.destroyed&&d.device===e&&!d.destroyed),N(l===u&&f>0&&f%4==0&&s>=0&&s+f<=d.byteLength);let p=r===`uniform`;N(!i&&(p||r===`storage`||r===`read-only-storage`));let m=p?e.limits.minUniformBufferOffsetAlignment:e.limits.minStorageBufferOffsetAlignment;return N(!m||s%m===0),N(d.usage&(p?O.UNIFORM:O.STORAGE)),o instanceof O&&s===0&&f===o.byteLength?o:{buffer:o,offset:s,size:f}}var Ui=class extends E{device;id;inputs={};sourceLayouts;stepMode=`vertex`;claimedNames=new Set;layouts=[];buffers={};byteOffsets={};constants={};rowCount;vertexCount;instanceCount;constantBuffers={};constructor(e,t,n){super(n),this.device=e,this.id=t}setInputs(e,t,n,r=!0){if(r)Ri(e);else for(let t of Object.values(e))t&&!q(t)&&N(t.data.length===1);this.claimedNames.clear(),this.inputs=e,this.sourceLayouts=t,this.stepMode=n,this.rowCount=void 0,this.vertexCount=void 0,this.instanceCount=void 0;let i=t??Object.entries(e).flatMap(([e,t])=>t&&!q(t)&&t.bufferLayout?[{...t.bufferLayout,name:e}]:[]),a=Object.entries(e).flatMap(([e,t])=>{if(!t||i.some(t=>t.name===e||t.attributes?.some(t=>t.attribute===e)))return[];N(t.format);let r=t.format;return[{name:e,stepMode:n,byteStride:q(t)?0:t.byteStride,attributes:[{attribute:e,format:r,byteOffset:0}]}]}),o=[...i,...Gi(e,a)];for(let[t,i]of Object.entries(e))if(i){if(!q(i)&&!Array.isArray(i.data))throw TypeError(`Expected a GPU vector or constant for ${t}`);!q(i)&&r&&((o.find(e=>e.name===t||e.attributes?.some(e=>e.attribute===t))?.stepMode??n)===`instance`?(N(this.instanceCount===void 0||this.instanceCount===i.length),this.instanceCount=i.length):(N(this.vertexCount===void 0||this.vertexCount===i.length),this.vertexCount=i.length),this.rowCount=n===`instance`?this.instanceCount:this.vertexCount),this.claimedNames.add(t)}this.layouts=o.flatMap(t=>{let r=e[t.name],i=t.attributes??(t.format?[{attribute:t.name,format:t.format,byteOffset:0}]:[]),a=i.filter(t=>q(e[t.attribute])),o={...t,stepMode:t.stepMode??n};return this.device.type!==`webgpu`||r&&!q(r)&&r.bufferLayout||!a.length||a.length===i.length?[{...o,byteStride:a.length===i.length&&a.length?0:o.byteStride}]:[{...o,attributes:i.filter(t=>!q(e[t.attribute]))},{...o,name:`${t.name}-constants`,byteStride:0,attributes:a}]}),this.buffers={},this.byteOffsets={},this.constants={};let s=new Set;for(let t of this.layouts){this.claimedNames.add(t.name);let n=t.attributes??(t.format?[{attribute:t.name,format:t.format,byteOffset:0}]:[]);for(let e of n)this.claimedNames.add(e.attribute);let r=e[t.name];if(r&&!q(r)){let e=r.bufferLayout||!r.format?0:(n.find(e=>e.attribute===t.name)??n[0])?.byteOffset??0;this.bindVector(t.name,r,e)}let i=0;for(let r of n){let n=e[r.attribute]??(r.attribute===t.name?e[t.name]:void 0);n&&(N(n.format===void 0||n.format===r.format),q(n)?(this.constants[r.attribute]=Wi(n),i=Math.max(i,(r.byteOffset??0)+n.byteLength)):this.buffers[t.name]||this.bindVector(t.name,n,r.byteOffset??0))}if(this.device.type===`webgpu`&&i&&!this.buffers[t.name]){let r=new Uint8Array(Math.ceil(i/4)*4);for(let t of n){let n=e[t.attribute];q(n)&&r.set(new Uint8Array(n.value.buffer,n.value.byteOffset,n.byteLength),t.byteOffset??0)}let a=this.constantBuffers[t.name];if(!a||a.byteLength<r.byteLength){let e=a;a=this.adopt(this.device.createBuffer({id:`${this.id}-${t.name}-constant`,byteLength:r.byteLength,usage:O.VERTEX|O.COPY_DST|O.COPY_SRC})),this.constantBuffers[t.name]=a,e&&this.destroyResourceIfOwned(e)}a.write(r),this.buffers[t.name]=a,s.add(t.name)}}for(let[e,t]of Object.entries(this.constantBuffers))s.has(e)||(this.destroyResourceIfOwned(t),delete this.constantBuffers[e])}get batchCount(){let e=Object.values(this.inputs).find(e=>e&&!q(e));return e&&!q(e)?e.data.length:1}getBatch(e){return Object.fromEntries(Object.entries(this.inputs).map(([t,n])=>{if(!n||q(n))return[t,n];let r=n.data[e];return[t,{...n,length:r?.length??0,data:r?[r]:[]}]}))}onDestroy(){this.constantBuffers={}}bindVector(e,t,n){let r=t.data[0];if(!r)return;let i=r.byteOffset-n;N(i>=0),this.buffers[e]=r.buffer,this.byteOffsets[e]=i}};function q(e){return!!(e&&`isConstant`in e&&e.isConstant)}function Wi(e){let t=D.getVertexFormatInfo(e.format);if(e.format===`snorm10-10-10-2`){let t=e.value[0];return new Float32Array([Math.max(-1,(t<<22>>22)/511),Math.max(-1,(t<<12>>22)/511),Math.max(-1,(t<<2>>22)/511),Math.max(-1,t>>30)])}if(e.format===`unorm10-10-10-2`){let t=e.value[0];return new Float32Array([(t&1023)/1023,(t>>>10&1023)/1023,(t>>>20&1023)/1023,(t>>>30)/3])}let n=Array.from(e.value);if(e.format===`unorm8x4-bgra`&&([n[0],n[2]]=[n[2],n[0]]),t.normalized){let r=e.value.BYTES_PER_ELEMENT*8,i=2**r-1;return new Float32Array(n.map(e=>t.signed?(e+2**(r-1))/i*2-1:e/i))}return t.integer?t.signed?new Int32Array(n):new Uint32Array(n):new Float32Array(n)}function Gi(e,t){let n=[],r,i=0,a=[...t].sort((t,n)=>{let r=e[t.name],i=e[n.name];return(r&&!q(r)?r.data[0]?.byteOffset??0:0)-(i&&!q(i)?i.data[0]?.byteOffset??0:0)});for(let t of a){let a=e[t.name],o=t.attributes[0];if(q(a)){r||(r={...t,attributes:[]},n.push(r));let e=Math.min(4,a.byteLength);i=Math.ceil(i/e)*e,r.attributes.push({...o,byteOffset:i}),i+=a.byteLength;continue}let s=n.find(n=>{let r=e[n.name];if(!r||q(r)||!r.data.length||!a.data.length)return!1;let i=a.data[0].byteOffset-r.data[0].byteOffset;return n.stepMode===t.stepMode&&n.byteStride===t.byteStride&&i>=0&&i+a.rowByteLength<=a.byteStride&&a.data.every((e,t)=>{let n=r.data[t];return e.buffer===n.buffer&&e.byteStride===n.byteStride&&e.byteOffset-n.byteOffset===i})});if(s){let t=e[s.name];s.attributes.push({...o,byteOffset:a.data[0].byteOffset-t.data[0].byteOffset})}else n.push({...t,attributes:[...t.attributes]})}return n}function Ki(e){return(Array.isArray(e)?e.length===0||typeof e[0]==`number`:ArrayBuffer.isView(e)&&!(e instanceof DataView))||typeof e==`number`||typeof e==`boolean`}function qi(e,t={}){let n={bindings:{},uniforms:{}};return Object.keys(e).forEach(r=>{let i=e[r];Object.prototype.hasOwnProperty.call(t,r)||Ki(i)?n.uniforms[r]=i:n.bindings[r]=i}),n}var Ji=class{options={disableWarnings:!1};modules;moduleUniforms;moduleBindings;directBindings={};constructor(e,t){Object.assign(this.options,t);let n=U(Object.values(e).filter(na));for(let t of n)e[t.name]=t;T.log(1,`Creating ShaderInputs with modules`,Object.keys(e))(),this.modules=e,this.moduleUniforms={},this.moduleBindings={};for(let[t,n]of Object.entries(e))n&&(this._addModule(n),n.name&&t!==n.name&&!this.options.disableWarnings&&T.warn(`Module name: ${t} vs ${n.name}`)())}destroy(){}setProps(e){e.bindings&&Object.assign(this.directBindings,e.bindings);for(let t of Object.keys(e)){if(t===`bindings`)continue;let n=t,r=e[n]||{},i=this.modules[n];if(!i)this.options.disableWarnings||T.warn(`Module ${t} not found`)();else{let e=this.moduleUniforms[n],t=this.moduleBindings[n],{uniforms:a,bindings:o}=qi(i.getUniforms?.(r,e)||r,i.uniformTypes);this.moduleUniforms[n]=Yi(e,a,i.uniformTypes),this.moduleBindings[n]={...t,...o}}}}getModules(){return Object.values(this.modules)}addModules(e){let t=U(e);for(let e of t){let t=e.name;this.modules[t]||(this.modules[t]=e,this._addModule(e))}}getUniformValues(){return this.moduleUniforms}getBindingValues(){let e={};for(let t of Object.values(this.moduleBindings))Object.assign(e,t);return Object.assign(e,this.directBindings),e}getModuleBindingValues(e){let t=this.moduleBindings[e];return t?{...t}:{}}getDebugTable(){let e={};for(let[t,n]of Object.entries(this.moduleUniforms))for(let[r,i]of Object.entries(n))e[`${t}.${r}`]={type:this.modules[t].uniformTypes?.[r],value:String(i)};return e}_addModule(e){let t=e.name;this.moduleUniforms[t]=Yi({},e.defaultUniforms||{},e.uniformTypes),this.moduleBindings[t]={}}};function Yi(e={},t={},n={}){let r=e;for(let i in t){if(!Object.hasOwn(t,i))continue;let a=t[i];a===void 0||Zi(e[i],a)||(r===e&&(r={...e}),r[i]=Qi(e[i],a,n[i]))}return r}var Xi=16;function Zi(e,t){if(typeof t!=`object`)return Object.is(e,t);if(!Array.isArray(e)||!ea(t)||!(`length`in t)||e.length!==t.length||e.length>Xi)return!1;for(let n=0;n<e.length;n++)if(!Object.is(e[n],t[n]))return!1;return!0}function Qi(e,t,n){if(!n||typeof n==`string`)return $i(t);if(Array.isArray(n)){if(ea(t)||!Array.isArray(t))return $i(t);let r=Array.isArray(e)&&!ea(e)?[...e]:[],i=r.slice();for(let e=0;e<t.length;e++){let a=t[e];a!==void 0&&(i[e]=Qi(r[e],a,n[0]))}return i}if(!ta(t))return $i(t);let r=n,i=ta(e)?e:{},a={...i};for(let[e,n]of Object.entries(t))n!==void 0&&(a[e]=Qi(i[e],n,r[e]));return a}function $i(e){return ArrayBuffer.isView(e)?Array.prototype.slice.call(e):Array.isArray(e)?ea(e)?e.slice():e.map(e=>e===void 0?void 0:$i(e)):ta(e)?Object.fromEntries(Object.entries(e).map(([e,t])=>[e,t===void 0?void 0:$i(t)])):e}function ea(e){return ArrayBuffer.isView(e)||Array.isArray(e)&&(e.length===0||typeof e[0]==`number`)}function ta(e){return!!e&&typeof e==`object`&&!Array.isArray(e)&&!ArrayBuffer.isView(e)}function na(e){return!!e?.dependencies}var J=2,ra=1e4,ia=`render pipeline initialization failed`,aa=[`stencil8`,`depth16unorm`,`depth24plus`,`depth24plus-stencil8`,`depth32float`,`depth32float-stencil8`],oa=class e extends E{static async createAsync(e,t){let n=!r.getAsyncCompilation(e),i=n?r.beginAsyncCompilation(e):r.getAsyncCompilation(e),a;try{a=new this(e,t)}finally{n&&r.endAsyncCompilation(e,i)}try{return n?await Promise.all(i):await a._pipelineInitialization,a}catch(e){throw a.destroy(),e}}static defaultProps={...A.defaultProps,inferDrawCount:`no`,enforceMatchingVectorLengths:!0,geometry:null,attributeVectors:void 0,graphOutputs:void 0,source:void 0,sourceLanguage:void 0,vs:null,fs:null,id:`unnamed`,handle:void 0,userData:{},defines:{},modules:[],plugins:[],indexBuffer:null,indexCount:void 0,firstVertex:0,firstIndex:0,attributes:{},constantAttributes:{},bindings:{},uniforms:{},varyings:[],isInstanced:void 0,instanceCount:0,vertexCount:0,shaderInputs:void 0,pipelineFactory:void 0,shaderFactory:void 0,transformFeedback:void 0,shaderAssembler:void 0,debugShaders:void 0,disableWarnings:void 0};device;id;source;vs;fs;pipelineFactory;shaderFactory;userData={};parameters;_drawPipelineOverrides;topology;bufferLayout;isInstanced=void 0;instanceCount=0;vertexCount;indexCount;firstVertex;firstIndex;indexBuffer=null;bufferAttributes={};constantAttributes={};bindings={};vertexArray;transformFeedback=null;pipeline;shaderInputs;_uniformStore;_attributeInfos={};props;batchUniformBuffer;graphBindings;geometryVectorBindings;attributeVectorBindings;explicitBufferLayout=[];constructorDrawCounts;constructorDrawOffsets;drawingVectorBatches=!1;indexVector=null;currentAttributes={};currentAttributeByteOffsets={};_dynamicIndexBufferSource=null;_dynamicAttributeBufferSources={};_colorAttachmentFormats;_depthStencilAttachmentFormat;_pipelineNeedsUpdate=`newly created`;_pipelineRequest=0;_installedPipelineRequest=0;_needsRedraw=`initializing`;_drawBlockedReason=!1;_vertexCountSet=!1;_lastDrawTimestamp=-1;_bindingTable=[];_pipelineInitialization;get[Symbol.toStringTag](){return`Model`}toString(){return`Model(${this.id})`}constructor(t,n){super(),this.constructorDrawOffsets={firstVertex:n.firstVertex,firstIndex:n.firstIndex};let i=this.constructor.defaultProps;this.constructorDrawCounts={vertexCount:n.vertexCount??(i.vertexCount||void 0),instanceCount:n.instanceCount??(i.instanceCount||void 0)};let a=i.shaderAssembler,o=Object.hasOwn(n,`vertexCount`);this.props={...i,...n,shaderAssembler:n.shaderAssembler??(a&&sa(a,t.info.shadingLanguage)?a:t.info.shadingLanguage===`wgsl`?new hr:new ei)},this._vertexCountSet=o,n=this.props,this.id=n.id||_r(`model`),this.device=t,Object.assign(this.userData,n.userData),this.vertexCount=this.props.vertexCount,this.indexCount=this.props.indexCount,this.firstVertex=this.props.firstVertex,this.firstIndex=this.props.firstIndex,this.instanceCount=this.props.instanceCount,this.topology=this.props.topology,this.bufferLayout=this.props.bufferLayout,this.parameters=this.props.parameters,this._colorAttachmentFormats=this.props.colorAttachmentFormats,this.isInstanced=n.isInstanced??(n.instanceCount?!0:void 0),this.explicitBufferLayout=this.bufferLayout,this.geometryVectorBindings=new Ui(t,`${this.id}-geometry`,{owner:this}),this.attributeVectorBindings=new Ui(t,`${this.id}-attributes`,{owner:this});try{this._initializeProps(n);let e=ci(t),i=Pr(this.props.plugins,e.shaderLanguage),a=Fr(this.props.modules,i.modules),o=Object.fromEntries(a.map(e=>[e.name,e])),s=n.shaderInputs||new Ji(o,{disableWarnings:this.props.disableWarnings});n.shaderInputs&&i.modules.length>0&&s.addModules(i.modules),this.setShaderInputs(s);let c=Ai(this.props.modules,s.getModules()),l={...i.defines,...this.props.defines};if(this.device.type===`webgl`&&(this.props._uniformBlockLayouts=ki(c)),this.props.shaderLayout=Ei(this.props.shaderLayout,c)||null,this.device.type===`webgpu`&&this.props.source){let n=this.props.shaderAssembler;N(sa(n,`wgsl`));let r=this.props.debugShaders??t.props.debugShaders,{source:a,getUniforms:o,bindingTable:s,entryPoints:u={},shaderLayout:d}=n.assembleWGSLShader({platformInfo:e,...this.props,cacheWGSL:!t.props.debug&&(!r||r===`never`),modules:c,defines:l,pluginInjectionTargets:i.injectionTargets,pluginInjections:i.injections,pluginVertexInputs:i.vertexInputs,pluginInterStageVariables:i.interStageVariables});this.source=a,this.props.vertexEntryPoint=u.vertex||this.props.vertexEntryPoint,this.props.fragmentEntryPoint=u.fragment||this.props.fragmentEntryPoint,this._getModuleUniforms=o,this._bindingTable=s;let f=ca(d??t.getShaderLayout?.(this.source),i.vertexInputs),p=Di(this.props.shaderLayout,f,Object.keys(i.vertexInputs));this.props.shaderLayout=Ei(p||null,c)||null}else{let t=this.props.shaderAssembler;N(sa(t,`glsl`));let{vs:n,fs:r,getUniforms:a}=t.assembleGLSLShaderPair({platformInfo:e,...this.props,modules:c,defines:l,pluginInjectionTargets:i.injectionTargets,pluginInjections:i.injections,pluginVertexInputs:i.vertexInputs,pluginInterStageVariables:i.interStageVariables});this.vs=n,this.fs=r,this._getModuleUniforms=a,this._bindingTable=[]}this.pipelineFactory=n.pipelineFactory||r.getDefaultPipelineFactory(this.device),this.shaderFactory=n.shaderFactory||S.getDefaultShaderFactory(this.device);let u=r.getAsyncCompilation(this.device);u?(this._pipelineInitialization=this._initializePipelineAsync(n),u.push(this._pipelineInitialization)):(this.pipeline=this._updatePipeline(),this._initializePipelineResources(n))}catch(t){try{e.prototype.destroy.call(this)}finally{throw t}}}_initializeProps(e){if(e.geometry&&this.setGeometry(e.geometry),e.attributeVectors&&this.setAttributeVectors(e.attributeVectors),e.graphOutputs){N(!e.graphOutputs.attributes||!e.attributeVectors);for(let t of Object.keys(e.graphOutputs.attributes??{}))N(!e.attributes?.[t]&&!e.constantAttributes?.[t]);for(let t of Object.keys(e.graphOutputs.bindings??{}))N(!e.bindings?.[t]);this.graphBindings=new Vi(e.graphOutputs),this.graphBindings.updateAttributes(this)}}_usesManagedUniformBuffer(e){return!0}async _initializePipelineAsync(e){if(await this._updatePipelineAsync(),this.destroyed)throw Error(`Model destroyed during pipeline initialization`);this._initializePipelineResources(e)}_initializeAttributes(){this.applyVectorAttributes(),this.indexVector&&this.bindIndexVector()}_initializePipelineResources(e){this.vertexArray=this.adopt(this.device.createVertexArray({shaderLayout:this.pipeline.shaderLayout,bufferLayout:this.pipeline.bufferLayout})),this._initializeAttributes(),e.indexBuffer&&this.setIndexBuffer(e.indexBuffer),e.indexCount!==void 0&&this.setIndexCount(e.indexCount),this.constructorDrawOffsets.firstVertex!==void 0&&(this.firstVertex=this.constructorDrawOffsets.firstVertex),this.constructorDrawOffsets.firstIndex!==void 0&&(this.firstIndex=this.constructorDrawOffsets.firstIndex),e.isInstanced!==void 0&&(this.isInstanced=e.isInstanced),this.constructorDrawCounts.instanceCount!==void 0&&this.setInstanceCount(this.constructorDrawCounts.instanceCount),this.constructorDrawCounts.vertexCount!==void 0&&this.setVertexCount(this.constructorDrawCounts.vertexCount),e.attributes&&this.setAttributes(e.attributes),e.constantAttributes&&this.setConstantAttributes(e.constantAttributes),e.bindings&&this.applyBindings(e.bindings),this.graphBindings?.updateBindings(this),e.transformFeedback&&(this.transformFeedback=e.transformFeedback)}onBeforeDestroy(){this.pipeline&&(this.pipelineFactory.release(this.pipeline),this._releasePipelineShaders(this.pipeline.vs,this.pipeline.fs??null))}needsRedraw(){this._getBindingsUpdateTimestamp()>this._lastDrawTimestamp&&this.setNeedsRedraw(`contents of bound textures or buffers updated`);let e=this._needsRedraw;return this._needsRedraw=!1,e}setNeedsRedraw(e){this._needsRedraw||=e}getBindingDebugTable(){return this._bindingTable}predraw(e){this._syncDynamicBuffers(),this.updateShaderInputs(e),this.pipeline=this._updatePipeline()}draw(e,t){return t?this._withDrawParameters(e,t,()=>this._draw(e)):this._draw(e)}_withDrawParameters(e,{pipelineParameters:t,renderPassParameters:n},r){let i=this._drawPipelineOverrides,a=n&&e.getParameters();try{return t&&(this._drawPipelineOverrides=i?{...i,...t}:t),n&&e.setParameters(n),r()}finally{this._drawPipelineOverrides=i,a&&e.setParameters(a)}}drawCommand(e,t,n=0,r){return N(t.device===this.device&&!t.buffer.destroyed),N(t.type===`draw-indexed`==!!this.indexBuffer),this.drawIndirect(e,t.buffer,t.getCommandByteOffset(n),r)}drawIndirect(e,t,n=0,r){return N(this.device.type===`webgpu`&&(t.usage&O.INDIRECT)!==0),r?this._withDrawParameters(e,r,()=>this._draw(e,t,n)):this._draw(e,t,n)}_draw(e,t,n=0){if(this.graphBindings&&!this.drawingVectorBatches&&(this.graphBindings.updateAttributes(this),this.graphBindings.updateBindings(this)),this.indexVector?.length===0)return this._lastDrawTimestamp=this.device.timestamp,this._needsRedraw=!1,!0;if(!this.drawingVectorBatches&&(this.geometryVectorBindings.batchCount!==1||this.attributeVectorBindings.batchCount!==1))return t&&N(this.geometryVectorBindings.batchCount<=1&&this.attributeVectorBindings.batchCount<=1),this.drawVectorGroups(e);if(this._drawBlockedReason&&!this._pipelineNeedsUpdate)return T.info(J,`>>> DRAWING ABORTED ${this.id}: ${this._drawBlockedReason}`)(),!1;let r=this._areBindingsLoading();if(r)return T.info(J,`>>> DRAWING ABORTED ${this.id}: ${r} not loaded`)(),!1;this._syncAttachmentFormats(e);try{e.pushDebugGroup(`${this}.predraw(${e})`),this.device.type===`webgpu`?(this.updateShaderInputs(),this._syncDynamicBuffers(),this.pipeline=this._updatePipeline()):this.predraw(this.device.commandEncoder)}finally{e.popDebugGroup()}let i,a=this.pipeline.isErrored,o;try{e.pushDebugGroup(`${this}.draw(${e})`),this._logDrawCallStart(),this.pipeline=this._updatePipeline(),a=this.pipeline.isErrored;let r=this._drawPipelineOverrides?{...this._getDrawParameters(),...this._drawPipelineOverrides}:this._getDrawParameters();!a&&this.device.type===`webgpu`&&this._drawPipelineOverrides&&(o=this.pipelineFactory.createRenderPipeline({...this.pipeline.props,parameters:this._getPipelineParameters(r)}));let s=o??this.pipeline;if(s.isErrored)T.info(J,`>>> DRAWING ABORTED ${this.id}: ${ia}`)(),i=!1;else{let a=this.vertexArray.getDrawValidationError();if(a)T.info(J,`>>> DRAWING ABORTED ${this.id}: ${a}`)(),this._drawBlockedReason=a,i=!1;else{let a=this._getCurrentShaderLayout(),o=this._getBindings(a),c=this._getBindGroups(a,o),{indexBuffer:l}=this.vertexArray,u=l?this.indexCount??(this._vertexCountSet?this.vertexCount:l.byteLength/(l.indexType===`uint32`?4:2)):void 0;e.setPipeline(s),e.setBindings(c,{_bindGroupCacheKeys:this._getBindGroupCacheKeys()}),e.setVertexArray(this.vertexArray),t?(l?e.drawIndexedIndirect(t,n):e.drawIndirect(t,n),i=!0):i=this.isInstanced===!0&&this.instanceCount===0||e.draw({isInstanced:this.isInstanced,vertexCount:this.vertexCount,instanceCount:this.isInstanced?this.instanceCount:void 0,indexCount:u,firstVertex:this.firstVertex,firstIndex:this.firstIndex,transformFeedback:this.transformFeedback||void 0,uniforms:this.props.uniforms,parameters:r,topology:this.topology})}}}finally{e.popDebugGroup(),this._logDrawCallEnd(),o&&this.pipelineFactory.release(o)}return this._logFramebuffer(e),i?(this._lastDrawTimestamp=this.device.timestamp,this._needsRedraw=!1):a?(this._needsRedraw=ia,this._drawBlockedReason=ia):this._drawBlockedReason?this._needsRedraw=this._drawBlockedReason:this._needsRedraw=`waiting for resource initialization`,i}setGeometry(e){e&&this.setTopology(e.topology),this.setGeometryVectors(e?.attributes??{},e?.bufferLayout),this.setIndexVector(e?.indices??null),e?.vertexCount!==void 0&&this.setVertexCount(e.vertexCount)}setGeometryVectors(e,t){t??=this.getExplicitVectorLayouts(e)??this.getExplicitVectorLayouts(e,this.geometryVectorBindings.sourceLayouts),this.validateVectorLengthPolicy(),this.props.enforceMatchingVectorLengths&&Ri(e),this.props.enforceMatchingVectorLengths&&(!this.isInstanced||this.attributeVectorBindings.vertexCount!==void 0)&&Ri([...Object.values(e),...Object.values(this.attributeVectorBindings.inputs)]),this.geometryVectorBindings.setInputs(e,t,`vertex`,this.props.enforceMatchingVectorLengths),this.claimVectorLayouts(this.geometryVectorBindings),this.syncVectorBindings();let n=this.geometryVectorBindings.rowCount;N(n===void 0||this.attributeVectorBindings.vertexCount===void 0||n===this.attributeVectorBindings.vertexCount),this.props.inferDrawCount===`vertex`&&this.setVertexCount(n??this.attributeVectorBindings.vertexCount??0)}setAttributeVectors(e,t){t??=this.getExplicitVectorLayouts(e)??this.getExplicitVectorLayouts(e,this.attributeVectorBindings.sourceLayouts),this.isInstanced===void 0&&(t?.some(e=>e.stepMode===`instance`)||Object.values(e).some(e=>e&&`data`in e&&e.bufferLayout?.stepMode===`instance`))&&(this.isInstanced=!0);let n=!this.isInstanced||Object.entries(e).some(([e,n])=>n&&`data`in n&&(t?.find(t=>t.name===e||t.attributes?.some(t=>t.attribute===e))?.stepMode??n.bufferLayout?.stepMode)===`vertex`);this.validateVectorLengthPolicy(),n&&this.props.enforceMatchingVectorLengths&&Ri([...Object.values(this.geometryVectorBindings.inputs),...Object.values(e)]),this.attributeVectorBindings.setInputs(e,t,this.isInstanced?`instance`:`vertex`,this.props.enforceMatchingVectorLengths),this.claimVectorLayouts(this.attributeVectorBindings),this.syncVectorBindings(),this.props.inferDrawCount===`instance`&&this.attributeVectorBindings.instanceCount!==void 0&&this.setInstanceCount(this.attributeVectorBindings.instanceCount);let r=this.attributeVectorBindings.vertexCount;if(r!==void 0&&this.props.inferDrawCount===`vertex`){let e=this.geometryVectorBindings.rowCount;N(e===void 0||e===r),e===void 0&&this.setVertexCount(r)}}setGPUAttributes(e,t){this.setAttributeVectors(e,t)}setIndexVector(e){e&&(N(e.format===`uint8`||e.format===`uint16`||e.format===`uint32`),N(e.data.length<=1),N(e.byteStride===(e.format===`uint32`?4:e.format===`uint16`?2:1))),this.indexVector=e,this.vertexArray&&this.bindIndexVector()}bindIndexVector(){let e=this.indexVector,t=e?.data[0];t&&this.indexVector&&N((t.buffer instanceof K?t.buffer.buffer:t.buffer).indexType===this.indexVector.format&&t.byteOffset%this.indexVector.byteStride===0),this.indexVector=null,this.setIndexBuffer(t?.buffer??null),this.indexVector=e,this.indexCount=e?.length,this.setDrawOffsets({firstVertex:t?.byteOffset??0,firstIndex:t?t.byteOffset/this.indexVector.byteStride:0})}claimVectorLayouts(e){this.explicitBufferLayout=this.explicitBufferLayout.filter(t=>!e.claimedNames.has(t.name)&&!t.attributes?.some(t=>e.claimedNames.has(t.attribute)))}getExplicitVectorLayouts(e,t=this.explicitBufferLayout){let n=new Set(Object.keys(e)),r=t.filter(e=>n.has(e.name)||e.attributes?.some(e=>n.has(e.attribute)));return r.length?r:void 0}getVectorBufferLayout(){let e=[this.geometryVectorBindings,this.attributeVectorBindings];return[...this.explicitBufferLayout.filter(t=>!e.some(e=>e.claimedNames.has(t.name)||t.attributes?.some(t=>e.claimedNames.has(t.attribute)))),...this.geometryVectorBindings.layouts,...this.attributeVectorBindings.layouts]}syncVectorBindings(){let e=this.getVectorBufferLayout();this.vertexArray?(this.applyBufferLayout(e),this.applyVectorAttributes()):this.bufferLayout=e}applyVectorAttributes(){let e=new Set(this.bufferLayout.map(e=>e.name));for(let t of Object.keys(this.currentAttributes))e.has(t)||delete this.currentAttributes[t];this.setAttributes({...this.currentAttributes,...this.geometryVectorBindings.buffers,...this.attributeVectorBindings.buffers},{byteOffsets:{...this.currentAttributeByteOffsets,...this.geometryVectorBindings.byteOffsets,...this.attributeVectorBindings.byteOffsets},disableWarnings:!0}),this.device.type===`webgl`&&this.setConstantAttributes({...this.geometryVectorBindings.constants,...this.attributeVectorBindings.constants})}setGPUVectors(e,t){let n=Ii(this.id,e);N(n.length<=1),Fi(this.id,e,this.bufferLayout),n[0]&&this.setGPUData(n[0].data),this.setBatchDrawCount(n[0]?.rowCount??0,t?.count)}drawVectorGroups(t){let n=this.drawingVectorBatches,r=this._vertexCountSet;this.drawingVectorBatches=!0;try{let n=zi(this,this.geometryVectorBindings,this.attributeVectorBindings,()=>this.syncVectorBindings(),()=>e.prototype.draw.call(this,t),this.props.inferDrawCount);return n&&(this._lastDrawTimestamp=this.device.timestamp,this._needsRedraw=!1),n}finally{this._vertexCountSet=r,this.drawingVectorBatches=n}}drawBatches(e,t,n){return n?this._withDrawParameters(e,n,()=>this.drawExplicitBatches(e,t)):this.drawExplicitBatches(e,t)}drawExplicitBatches(t,{vectors:n,onBatch:r}){let i=Ii(this.id,n);Fi(this.id,n,this.bufferLayout);for(let e of Object.keys(n))N(!n[e]||this.currentAttributes[e]);let a={...this.currentAttributes},o={...this.currentAttributeByteOffsets},s={...this.bindings},c=this.instanceCount,l=this.vertexCount,u=this.isInstanced,d=this._vertexCountSet,f=this.drawingVectorBatches,p=this.device.type===`webgpu`&&i.length?new Le(this.device,this.shaderInputs.modules):void 0;if(p&&this._uniformStore.uniformBuffers.size){this.batchUniformBuffer??=new fi(this.device,{owner:this});let e=0;for(let t of this._uniformStore.uniformBuffers.keys())e+=this.batchUniformBuffer.getAlignedByteLength(p.getUniformBufferData(t).byteLength);this.batchUniformBuffer.prepare(e*i.length)}this.drawingVectorBatches=!0;let m=!0;try{for(let n of i){this.setGPUData(n.data),this.setBatchDrawCount(n.rowCount),r?.(n);let i={};try{if(p){p.setUniforms(this.shaderInputs.getUniformValues());for(let[e,t]of this._uniformStore.uniformBuffers){let n=`${e}Uniforms`;this.bindings[n]===t&&(i[n]=t,this.applyBindings({[n]:this.batchUniformBuffer.write(p.getUniformBufferData(e))}))}}m=e.prototype.draw.call(this,t)&&m}finally{this.applyBindings(i)}}}finally{p?.destroy(),this.setAttributes(a,{byteOffsets:o});for(let e of Object.keys(this.bindings))e in s||delete this.bindings[e];this.applyBindings(s),this.setInstanceCount(c),this.setVertexCount(l),this.isInstanced=u,this._vertexCountSet=d,this.drawingVectorBatches=f}return m}setGPUData(e){this.setAttributes(Object.fromEntries(Object.entries(e).map(([e,t])=>[e,t.buffer])),{byteOffsets:Object.fromEntries(Object.entries(e).map(([e,t])=>{let n=this.bufferLayout.find(t=>t.name===e),r=t.byteOffset-(n?.attributes?.[0]?.byteOffset??0);return N(r>=0),[e,r]}))})}validateVectorLengthPolicy(){N(this.props.enforceMatchingVectorLengths!==!1||this.props.inferDrawCount===`no`)}setBatchDrawCount(e,t=this.props.inferDrawCount===`no`?`none`:this.props.inferDrawCount){t===`instance`?this.setInstanceCount(e):t===`vertex`&&this.setVertexCount(e)}setTopology(e){e!==this.topology&&(this.topology=e,this._setPipelineNeedsUpdate(`topology`))}setBufferLayout(e){this.explicitBufferLayout=e;let t=this.geometryVectorBindings,n=this.attributeVectorBindings,r=this.getExplicitVectorLayouts(t.inputs)??t.sourceLayouts,i=this.getExplicitVectorLayouts(n.inputs)??n.sourceLayouts;t.setInputs(t.inputs,r,`vertex`,this.props.enforceMatchingVectorLengths),n.setInputs(n.inputs,i,this.isInstanced?`instance`:`vertex`,this.props.enforceMatchingVectorLengths),this.props.enforceMatchingVectorLengths&&(!this.isInstanced||n.vertexCount!==void 0)&&Ri([...Object.values(t.inputs),...Object.values(n.inputs)]),this.claimVectorLayouts(t),this.claimVectorLayouts(n),this.applyBufferLayout(this.getVectorBufferLayout())}applyBufferLayout(e){if(e=Ti(this.pipeline.shaderLayout,e),Ci(e,this.bufferLayout,-1))return;this.bufferLayout=e,this._setPipelineNeedsUpdate(`bufferLayout`),this.pipeline=this._updatePipeline();let t=this.vertexArray;this.vertexArray=this.adopt(this.device.createVertexArray({shaderLayout:this.pipeline.shaderLayout,bufferLayout:this.pipeline.bufferLayout})),this.destroyResourceIfOwned(t),this._dynamicAttributeBufferSources={},this.applyVectorAttributes(),this.indexBuffer&&this.vertexArray.setIndexBuffer(this.indexBuffer)}setParameters(e){Ci(e,this.parameters,2)||(this.parameters=e,this.device.type===`webgl`?this.setNeedsRedraw(`parameters`):this._setPipelineNeedsUpdate(`parameters`))}setInstanceCount(e){this.instanceCount=e,this.isInstanced===void 0&&e>0&&(this.isInstanced=!0),this.setNeedsRedraw(`instanceCount`)}setVertexCount(e){this.vertexCount=e,this._vertexCountSet=!0,this.setNeedsRedraw(`vertexCount`)}setIndexCount(e){this.indexCount=e,this.setNeedsRedraw(`indexCount`)}setDrawOffsets({firstVertex:e,firstIndex:t}){this.firstVertex=e,this.firstIndex=t,this.setNeedsRedraw(`drawOffsets`)}setShaderInputs(e){let t=new Le(this.device,e.modules,{owner:this}),n={};try{for(let[r,i]of Object.entries(e.modules))Oi(i)&&this._usesManagedUniformBuffer(r)&&(n[`${r}Uniforms`]=t.getManagedUniformBuffer(r))}catch(e){throw t.destroy(),e}let r=this._uniformStore;if(r?.owner===this){let e=new Set(Array.from(r.uniformBuffers.values()).filter(e=>e.owner===r));for(let[t,n]of Object.entries(this.bindings)){let r=ii(n)?n.buffer:n;r instanceof O&&e.has(r)&&delete this.bindings[t]}}this.shaderInputs=e,this._uniformStore=t,Object.assign(this.bindings,n),r&&this.destroyResourceIfOwned(r),this.setNeedsRedraw(`shaderInputs`)}updateShaderInputs(e){this._uniformStore.setUniforms(this.shaderInputs.getUniformValues(),e),this.applyBindings(this._getShaderInputBindings()),this.setNeedsRedraw(`shaderInputs`)}_getShaderInputBindings(){return this.shaderInputs.getBindingValues()}setBindings(e){this.applyBindings(e)}applyBindings(e){Object.assign(this.bindings,e),this.setNeedsRedraw(`bindings`)}setTransformFeedback(e){this.transformFeedback=e,this.setNeedsRedraw(`transformFeedback`)}setIndexBuffer(e){this.indexVector&&(this.indexCount=void 0,this.firstVertex=0,this.firstIndex=0),this.indexVector=null;let t=e instanceof K?e.buffer:e;this._dynamicIndexBufferSource=e instanceof K?{source:e,generation:e.generation}:null,this.bindIndexBuffer(t),this.setNeedsRedraw(`indexBuffer`)}setAttributes(e,t){Object.assign(this.currentAttributes,e);for(let n of Object.keys(e))this.currentAttributeByteOffsets[n]=t?.byteOffsets?.[n]??0;this._drawBlockedReason=!1;let n=t?.disableWarnings??this.props.disableWarnings;e.indices&&T.warn(`Model:${this.id} setAttributes() - indexBuffer should be set using setIndexBuffer()`)(),this.bufferLayout=Ti(this.pipeline.shaderLayout,this.bufferLayout);let r=new wi(this.bufferLayout);for(let[i,a]of Object.entries(e)){let e=a instanceof K?a.buffer:a,o=r.getBufferLayout(i);if(!o){n||T.warn(`Model(${this.id}): Missing layout for buffer "${i}".`)();continue}let s=r.getAttributeNamesForBuffer(o),c=!1;for(let r of s){let o=this._attributeInfos[r];if(o){let r=this.device.type===`webgpu`?this.vertexArray.getBufferSlot(o.bufferName):o.location;if(r===null){n||T.warn(`Model(${this.id}): Missing vertex array slot for buffer "${o.bufferName}".`)();continue}let s=t?.byteOffsets?.[i]??0;this.vertexArray.setBuffer(r,e,s),a instanceof K?this._dynamicAttributeBufferSources[r]={source:a,generation:a.generation,byteOffset:s}:delete this._dynamicAttributeBufferSources[r],c=!0}}!c&&!n&&T.warn(`Model(${this.id}): Ignoring buffer "${e.id}" for unknown attribute "${i}"`)()}this.setNeedsRedraw(`attributes`)}setConstantAttributes(e,t){for(let[n,r]of Object.entries(e)){let e=this._attributeInfos[n];e?this.vertexArray.setConstantWebGL(e.location,r):(t?.disableWarnings??this.props.disableWarnings)||T.warn(`Model "${this.id}: Ignoring constant supplied for unknown attribute "${n}"`)()}this.setNeedsRedraw(`constants`)}_areBindingsLoading(){for(let e of Object.values(this.bindings))if(li(e)&&!e.isReady)return e.id;return!1}_getBindings(e=this._getCurrentShaderLayout()){let t={};for(let[n,r]of Object.entries(this.bindings)){let i=la(n,r,e);i&&(t[n]=i)}return t}_getBindGroups(e=this._getCurrentShaderLayout(),t=this._getBindings(e)){return e.bindings.length?P(e,t):{0:t}}_getBindGroupCacheKeys(){return{}}_getBindingsUpdateTimestamp(){let e=0;this._dynamicIndexBufferSource&&(e=Math.max(e,this._dynamicIndexBufferSource.source.updateTimestamp));for(let t of Object.values(this._dynamicAttributeBufferSources))e=Math.max(e,t.source.updateTimestamp);for(let t of Object.values(this.bindings))t instanceof ee?e=Math.max(e,t.texture.updateTimestamp):t instanceof O||t instanceof j||t instanceof fe||t instanceof K?e=Math.max(e,t.updateTimestamp):li(t)?e=t.isReady?Math.max(e,t.updateTimestamp):1/0:ii(t)&&(e=Math.max(e,(t.buffer instanceof K,t.buffer.updateTimestamp)));return e}_setPipelineNeedsUpdate(e){this._pipelineNeedsUpdate||=e,this._drawBlockedReason=!1,this.setNeedsRedraw(e)}_getDrawParameters(){return this.parameters}_updatePipeline(){let e=this._preparePipelineUpdate();if(e){let t;try{t=this.pipelineFactory.createRenderPipeline(e.props)}catch(t){throw this._releasePipelineShaders(e.vertexShader,e.fragmentShader),this._pipelineNeedsUpdate=`pipeline creation failed`,t}this._finishPipelineUpdate(t,e.request)}return this.pipeline}async _updatePipelineAsync(){let e=this._preparePipelineUpdate();if(e){let t;try{t=await this.pipelineFactory.createRenderPipelineAsync(e.props)}catch(t){if(this._releasePipelineShaders(e.vertexShader,e.fragmentShader),!this.destroyed&&e.request<this._installedPipelineRequest)return this.pipeline;throw this._pipelineNeedsUpdate=`asynchronous pipeline creation failed`,t}if(this.destroyed)throw this.pipelineFactory.release(t),this._releasePipelineShaders(e.vertexShader,e.fragmentShader),Error(`Model destroyed during pipeline initialization`);if(e.request<this._installedPipelineRequest)return this.pipelineFactory.release(t),this._releasePipelineShaders(e.vertexShader,e.fragmentShader),this.pipeline;this._finishPipelineUpdate(t,e.request)}return this.pipeline}bindIndexBuffer(e){this.usesWebGPUStripTopology()&&e?.indexType!==this.indexBuffer?.indexType&&this._setPipelineNeedsUpdate(`stripIndexFormat`),this.indexBuffer=e,this.vertexArray.setIndexBuffer(e)}usesWebGPUStripTopology(){return this.device.type===`webgpu`&&(this.topology===`line-strip`||this.topology===`triangle-strip`)}_getPipelineParameters(e=this._getDrawParameters()){let t=this.indexBuffer?.indexType;this.usesWebGPUStripTopology()&&(t===`uint16`||t===`uint32`)&&(e={...e,stripIndexFormat:t});let n=this._depthStencilAttachmentFormat;if(n===!1){let{clearDepth:t,depthBias:n,depthBiasClamp:r,depthBiasSlopeScale:i,depthCompare:a,depthFormat:o,depthWriteEnabled:s,stencilBack:c,stencilCompare:l,stencilDepthFailOperation:u,stencilFailOperation:d,stencilFront:f,stencilPassOperation:p,stencilReadMask:m,stencilWriteMask:h,...g}=e;return g}let r=n&&e.depthFormat&&n!==e.depthFormat;if(this.device.type===`webgpu`&&!this.topology.startsWith(`triangle`)&&(`depthBias`in e||`depthBiasSlopeScale`in e||`depthBiasClamp`in e)){let{depthBias:t,depthBiasSlopeScale:i,depthBiasClamp:a,...o}=e;return r&&(o.depthFormat=n),o}return r?{...e,depthFormat:n}:e}_preparePipelineUpdate(){if(!this._pipelineNeedsUpdate)return null;let e=++this._pipelineRequest;this.pipeline&&T.log(1,`GPUVectorModel ${this.id}: Recreating pipeline because "${this._pipelineNeedsUpdate}".`)(),this._pipelineNeedsUpdate=!1;let t=null,n=null;try{t=this.shaderFactory.createShader({id:`${this.id}-vertex`,stage:`vertex`,source:this.source||this.vs,debugShaders:this.props.debugShaders}),this.source?n=t:this.fs&&(n=this.shaderFactory.createShader({id:`${this.id}-fragment`,stage:`fragment`,source:this.fs,debugShaders:this.props.debugShaders}))}catch(e){throw this._releasePipelineShaders(t,n),this._pipelineNeedsUpdate=`shader creation failed`,e}return{request:e,props:{...this.props,bindings:void 0,bufferLayout:this.bufferLayout,colorAttachmentFormats:this._colorAttachmentFormats,depthStencilAttachmentFormat:this._depthStencilAttachmentFormat===!1?void 0:this._depthStencilAttachmentFormat??this.props.depthStencilAttachmentFormat,topology:this.topology,parameters:this._getPipelineParameters(),bindGroups:void 0,vs:t,fs:n},vertexShader:t,fragmentShader:n}}_finishPipelineUpdate(e,t){let n=this.pipeline;this.pipeline=e,this._installedPipelineRequest=t,n&&(this.pipelineFactory.release(n),this._releasePipelineShaders(n.vs,n.fs??null)),this._attributeInfos=Be(e.shaderLayout,this.bufferLayout)}_releasePipelineShaders(e,t){e&&this.shaderFactory.release(e),t&&t!==e&&this.shaderFactory.release(t)}_lastLogTime=0;_logOpen=!1;_logDrawCallStart(){let e=T.level>3?0:ra;T.level<2||Date.now()-this._lastLogTime<e||(this._lastLogTime=Date.now(),this._logOpen=!0,T.group(J,`>>> DRAWING MODEL ${this.id}`,{collapsed:T.level<=2})())}_logDrawCallEnd(){if(this._logOpen){let e=pi(this.pipeline.shaderLayout,this.id);T.table(J,e)();let t=this.shaderInputs.getDebugTable();T.table(J,t)();let n=this._getAttributeDebugTable();T.table(J,this._attributeInfos)(),T.table(J,n)(),T.groupEnd(J)(),this._logOpen=!1}}_drawCount=0;_logFramebuffer(e){let t=this.device.props.debugFramebuffers;if(this._drawCount++,!t)return;let n=e.props.framebuffer;gi(e,n,{id:n?.id||`${this.id}-framebuffer`,minimap:!0})}_getAttributeDebugTable(){let e={};for(let[t,n]of Object.entries(this._attributeInfos)){let r=this.vertexArray.attributes[n.location];e[n.location]={name:t,type:n.shaderType,values:r?this._getBufferOrConstantValues(r,n.bufferDataType):`null`}}if(this.vertexArray.indexBuffer){let{indexBuffer:t}=this.vertexArray,n=t.indexType===`uint32`?new Uint32Array(t.debugData):new Uint16Array(t.debugData);e.indices={name:`indices`,type:t.indexType,values:n.toString()}}return e}_getBufferOrConstantValues(e,t){let n=M.getTypedArrayConstructor(t);return(e instanceof O?new n(e.debugData):e).toString()}_getCurrentShaderLayout(){return this.pipeline?.shaderLayout||this.props.shaderLayout||{bindings:[]}}_syncDynamicBuffers(){if(this._dynamicIndexBufferSource&&this._dynamicIndexBufferSource.generation!==this._dynamicIndexBufferSource.source.generation){let e=this._dynamicIndexBufferSource.source.buffer;this.bindIndexBuffer(e),this._dynamicIndexBufferSource.generation=this._dynamicIndexBufferSource.source.generation,this.setNeedsRedraw(`dynamic index buffer`)}for(let[e,t]of Object.entries(this._dynamicAttributeBufferSources))t.generation!==t.source.generation&&(this.vertexArray.setBuffer(Number(e),t.source.buffer,t.byteOffset),t.generation=t.source.generation,this.setNeedsRedraw(`dynamic attribute buffer`))}_syncAttachmentFormats(e){if(this.device.type!==`webgpu`)return;let t=e.framebuffer||e.props.framebuffer,n=e.props,r=n.colorAttachmentFormats??t?.colorAttachments?.map(e=>ua(e?.texture?.format)),i=t?.depthStencilAttachment,a=n.depthStencilAttachmentFormat??(t?i?da(i.props?.format??i.texture?.format):!1:void 0);(!Ci(this._colorAttachmentFormats,r,1)||this._depthStencilAttachmentFormat!==a)&&(this._colorAttachmentFormats=r,this._depthStencilAttachmentFormat=a,this._setPipelineNeedsUpdate(`attachment formats`))}};function sa(e,t){return e.shaderLanguage!==void 0&&e.shaderLanguage!==t?!1:t===`glsl`?`assembleGLSLShaderPair`in e&&typeof e.assembleGLSLShaderPair==`function`:`assembleWGSLShader`in e&&typeof e.assembleWGSLShader==`function`}function ca(e,t){return!e||Object.keys(t).length===0?e:{...e,attributes:e.attributes.map(e=>{let n=e.name.startsWith(`_luma_`)?e.name.slice(6):null;return n&&t[n]?{...e,name:n}:e})}}function la(e,t,n){if(li(t)){let r=di(n,e,{fallbackGroup:0});return r?t.resolveTextureBinding(r):null}return t instanceof K?t.buffer:ii(t)?oi(t):t}function ua(e){return e&&!fa(e)?e:null}function da(e){return e&&fa(e)?e:void 0}function fa(e){return aa.includes(e)}var pa=class extends E{id;userData={};topology;bufferLayout=[];vertexCount;indices;attributes;constructor(e,t=[...Object.values(e.attributes),...e.indices?[e.indices]:[]]){if(super(),this.id=e.id||_r(`geometry`),this.topology=e.topology,this.indices=e.indices||null,this.attributes=e.attributes,this.vertexCount=e.vertexCount,this.bufferLayout=e.bufferLayout||[],this.indices&&!(this.indices.usage&O.INDEX))throw Error(`Index buffer must have INDEX usage`);try{for(let e of t)this.adopt(e);e.owner!==void 0&&this.transferOwnershipTo(e.owner)}catch(e){for(let e of this.ownedResources)e.transferOwnershipTo(void 0);throw e}}getVertexCount(){return this.vertexCount}getAttributes(){return this.attributes}getIndexes(){return this.indices||null}_calculateVertexCount(e){return e.byteLength/12}};function ma(e,t,n){if(t instanceof pa)return t;let r=kr(t),i=ha(e,r),a={};try{let t=ga(e,r);return a=t.attributes,new pa({owner:n?.owner,topology:r.topology||`triangle-list`,bufferLayout:t.bufferLayout,vertexCount:r.vertexCount,indices:i,attributes:a})}catch(e){i?.destroy();for(let e of Object.values(a))e.destroy();throw e}}function ha(e,t){if(!t.indices)return;let n=t.indices.value;return e.createBuffer({usage:O.INDEX,data:n})}function ga(e,t){let n={};try{for(let[r,i]of Object.entries(t.attributes)){let a=t.bufferLayout?.find(e=>e.name===r)?.name||Dr(r);i&&(n[a]=e.createBuffer({data:i.value,id:`${r}-buffer`}))}return{attributes:n,bufferLayout:t.bufferLayout||Or(t.attributes),vertexCount:t.vertexCount}}catch(e){for(let e of Object.values(n))e.destroy();throw e}}var Y=class extends E{attributes;indices;topology;vertexCount;bufferLayout;constructor(e){super(e),this.attributes=e.attributes,this.indices=e.indices??null,this.topology=e.topology??`triangle-list`,this.vertexCount=e.vertexCount,this.bufferLayout=e.bufferLayout}};function _a(e,t){let n={};for(let[t,r]of Object.entries(e.attributes)){let i=e.bufferLayout.find(e=>e.name===t),a=i?.format,o=i?.byteStride??(a?D.getVertexFormatInfo(a).byteLength:0),s=e.indices&&o?Math.floor(r.byteLength/o):e.vertexCount;n[t]={name:t,format:a,length:s,byteStride:o,rowByteLength:o,bufferLayout:i,data:[{buffer:r,byteOffset:0,length:s,format:a,byteStride:o,rowByteLength:o}]}}if(e.indices){let e=Math.min(...Object.values(n).map(e=>e.length));for(let[t,r]of Object.entries(n))n[t]={...r,length:e,data:r.data.map(t=>({...t,length:e}))}}let r=e.indices,i=r?.indexType===`uint32`?4:r?.indexType===`uint8`?1:2,a=r?r.byteLength/i:0,o=r?{name:`indices`,format:r.indexType,length:a,byteStride:i,rowByteLength:i,data:[{buffer:r,byteOffset:0,length:a,format:r.indexType,byteStride:i,rowByteLength:i}]}:null;return new Y({owner:t?.owner,attributes:n,indices:o,topology:e.topology,vertexCount:e.vertexCount,bufferLayout:e.bufferLayout})}var va=class e extends oa{static defaultProps={...oa.defaultProps,material:void 0};static createRenderExecutable(t,n,r){N(!r.graphOutputs);let i=new e(t,{...r,bufferLayout:[...r.bufferLayout??[],...n.bufferLayout]});return{prepare(e){n.apply(i,e),i.predraw(e.commandEncoder)},encode(e){let t=n.indirect;t?(N(t.type===`draw-indexed`==!!i.indexBuffer),i.drawIndirect(e.renderPass,e.getBuffer(t.buffer),t.byteOffset)):i.draw(e.renderPass)},destroy:()=>i.destroy()}}get sourceGeometry(){return this.sourceGeometryValue}constructor(e,t){let n=t.geometry===void 0?new.target.defaultProps.geometry:t.geometry;ya(n);let r=n&&!(n instanceof Y)?ma(e,n):null;try{let i=r?_a(r):n;super(e,{...t,geometry:i instanceof Y?i:null})}catch(e){throw r&&r.owner===void 0&&r.destroy(),e}let i=r??(n instanceof Y?n:null);i&&this.adopt(i),this._gpuGeometry=r,this.sourceGeometryValue=t.sourceGeometry??n,r&&this.setIndexCount(this.props.indexCount);try{t.bindings&&this.adoptTextureBindings(t.bindings)}catch(e){throw super.destroy(),e}}adoptTextureBindings(e){let t=[];try{for(let n of Object.values(e)){if(!(n instanceof j))continue;let e=n.owner;this.adopt(n),e===void 0&&t.push(n)}}catch(e){for(let e of t)e.transferOwnershipTo(void 0);throw e}}_initializeProps(e){this.material=e.material||null,this._gpuGeometry=null,this.sourceGeometryValue=null,e.geometry&&super.setGeometry(e.geometry),super._initializeProps({...e,geometry:null})}_initializeAttributes(){super._initializeAttributes(),this._gpuGeometry&&super.setIndexCount(this.indexCountOverride)}onBeforeDestroy(){try{super.onBeforeDestroy()}finally{this._gpuGeometry=null,this.sourceGeometryValue=null}}setGeometry(e){ya(e);let t=this.getOwnedGeometry(this._gpuGeometry??this.props.geometry),n=e&&!(e instanceof Y)?ma(this.device,e):null,r=n?_a(n):e;try{super.setGeometry(r instanceof Y?r:null)}catch(t){throw n&&n.owner===void 0&&n!==e&&n.destroy(),t}let i=n??(e instanceof Y?e:null);i&&this.adopt(i),this._gpuGeometry=n,this.props.geometry=r instanceof Y?r:null,t&&t!==this.getOwnedGeometry(i)&&t.destroy(),e instanceof Y||super.setIndexCount(this.indexCountOverride),this.sourceGeometryValue=e}getOwnedGeometry(e){for(let t=e;t;t=t.owner)if(t.owner===this)return t}setIndexCount(e){this.indexCountOverride=e,super.setIndexCount(e)}setMaterial(e){this.material=e,this.setNeedsRedraw(`material`)}_usesManagedUniformBuffer(e){return!this.material?.ownsModule(e)}updateShaderInputs(e){super.updateShaderInputs(e),this.material?.updateShaderInputs(e)}_getShaderInputBindings(){let e=super._getShaderInputBindings(),t=this.material;return t?Object.fromEntries(Object.entries(e).filter(([e])=>!t.ownsBinding(e))):e}_areBindingsLoading(){let e=super._areBindingsLoading();if(e)return e;for(let e of Object.values(this.material?.bindings||{}))if(li(e)&&!e.isReady)return e.id;return!1}_getBindGroups(e=this._getCurrentShaderLayout(),t=this._getBindings(e)){let n=super._getBindGroups(e,t);for(let[t,r]of Object.entries(this.material?.getBindingsByGroup(e)||{})){let e=Number(t);n[e]={...n[e]||{},...r}}return n}_getBindGroupCacheKeys(){let e=this.material?.getBindGroupCacheKey(3);return e?{3:e}:{}}_getBindingsUpdateTimestamp(){return Math.max(super._getBindingsUpdateTimestamp(),this.material?.getBindingsUpdateTimestamp()||0)}};function ya(e){(e instanceof Y||e instanceof pa)&&N(!e.destroyed)}var ba=`
@group(0) @binding(0) var history: texture_2d<f32>;
@group(0) @binding(1) var earth: texture_2d<f32>;
struct Presentation {viewport: vec4f, orbit: vec4f};
@group(0) @binding(3) var<uniform> presentation: Presentation;
const PI: f32 = 3.14159265359;
@fragment fn fragmentMain(input: Vertex) -> @location(0) vec4f {
  if (presentation.viewport.w < 0.5) {return textureLoad(history, vec2i(input.position.xy), 0);}
  let screen = (input.position.xy - presentation.viewport.xy * 0.5) / (min(presentation.viewport.x, presentation.viewport.y) * 0.41);
  let radius = length(screen);
  let background = vec3f(0.006, 0.013, 0.028);
  if (radius > 1.0) {
    let halo = exp(-max(radius - 1.0, 0.0) * 28.0) * 0.3;
    return vec4f(background + vec3f(0.08, 0.4, 0.8) * halo, 1);
  }
  let normal = vec3f(screen.x, -screen.y, sqrt(max(0.0, 1.0 - radius * radius)));
  let pitch = presentation.orbit.x;
  let surfaceNormal = vec3f(normal.x, cos(pitch) * normal.y + sin(pitch) * normal.z,
    -sin(pitch) * normal.y + cos(pitch) * normal.z);
  let longitude = atan2(surfaceNormal.x, surfaceNormal.z) + presentation.viewport.z;
  let latitude = asin(clamp(surfaceNormal.y, -1.0, 1.0));
  let coordinates = vec2f(fract(longitude / (2.0 * PI) + 0.5), 0.5 - latitude / PI);
  let surface = textureLoad(earth, clamp(vec2i(coordinates * vec2f(textureDimensions(earth))), vec2i(0), vec2i(textureDimensions(earth)) - 1), 0).rgb;
  let light = 0.2 + 0.8 * max(dot(normal, normalize(vec3f(-0.5, 0.4, 1.0))), 0.0);
  let ocean = vec3f(0.018, 0.055, 0.09);
  let land = surface * vec3f(0.25, 0.4, 0.45);
  let base = (ocean + land) * light;
  let dimensions = vec2i(textureDimensions(history));
  let grid = coordinates * vec2f(dimensions) - 0.5;
  let lower = vec2i(floor(grid));
  let fraction = fract(grid);
  let left = (lower.x + dimensions.x) % dimensions.x;
  let right = (left + 1) % dimensions.x;
  let top = clamp(lower.y, 0, dimensions.y - 1);
  let bottom = clamp(lower.y + 1, 0, dimensions.y - 1);
  let trailColor = mix(
    mix(textureLoad(history, vec2i(left, top), 0).rgb, textureLoad(history, vec2i(right, top), 0).rgb, fraction.x),
    mix(textureLoad(history, vec2i(left, bottom), 0).rgb, textureLoad(history, vec2i(right, bottom), 0).rgb, fraction.x), fraction.y);
  let trails = max(trailColor - vec3f(0.018, 0.035, 0.055), vec3f(0));
  let rim = pow(1.0 - normal.z, 4.0);
  // Compress dense HDR trails without clipping their hue or washing out the Earth.
  let peak = max(trails.r, max(trails.g, trails.b));
  // Suppress the diffuse low-energy veil while retaining a bounded, bright core.
  // Fewer, wider streaks remain distinct instead of blending into an opaque atlas.
  let contrast = smoothstep(0.015, 0.16, peak);
  let intensity = 0.52 * (1.0 - exp(-peak * 3.0)) * contrast;
  let windGlow = trails / max(peak, 0.00001) * intensity;
  let color = base + windGlow * (0.45 + 0.55 * light) + rim * vec3f(0.06, 0.28, 0.5);
  return vec4f(color, 1);
}`;function xa(e,t){return new o(e,{id:`scientific-flow-advection`,source:`
struct Parameters {
  domain: vec4<f32>,
  simulation: vec4<f32>,
  counters: vec4<u32>,
  temporal: vec4<f32>
};
${t?`@group(0) @binding(0) var<storage, read> values: array<u32>; var<private> parameters: Parameters;`:`@group(0) @binding(0) var<uniform> parameters: Parameters;`}
@group(0) @binding(1) var<storage, read> previous: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read_write> next: array<vec4<f32>>;
@group(0) @binding(3) var velocityField: texture_2d<f32>;
@group(0) @binding(4) var nextVelocityField: texture_2d<f32>;

${l}
fn hash(x: u32) -> f32 {
  var value = x;
  value = (value ^ (value >> 16u)) * 2246822519u;
  value = (value ^ (value >> 13u)) * 3266489917u;
  return f32((value ^ (value >> 16u)) >> 8u) / 16777216.0;
}
fn advect(initial: vec4<f32>, particleIndex: u32, substep: u32) -> vec4<f32> {
  var particle = initial;
  // Interpolate between batch endpoints so the final stage lands exactly on its snapshot.
  let fraction = mix(parameters.temporal.x, parameters.temporal.y, f32(substep) / parameters.temporal.z);
  let middleFraction = mix(parameters.temporal.x, parameters.temporal.y, (f32(substep) + 0.5) / parameters.temporal.z);
  let endFraction = mix(parameters.temporal.x, parameters.temporal.y, f32(substep + 1u) / parameters.temporal.z);
  let deltaTime = parameters.simulation.x;
  let first = velocity(particle.xy, fraction);
  let midpoint = particle.xy + first.xy * (deltaTime * 0.5);
  let middle = velocity(midpoint, middleFraction);
  var destination = particle.xy + middle.xy * deltaTime;
  var stagesValid = middle.z;
  if (parameters.simulation.z > 0.5) {
    let third = velocity(particle.xy + middle.xy * (deltaTime * 0.5), middleFraction);
    let fourth = velocity(particle.xy + third.xy * deltaTime, endFraction);
    destination = particle.xy + (first.xy + 2.0 * middle.xy + 2.0 * third.xy + fourth.xy) * (deltaTime / 6.0);
    stagesValid = min(stagesValid, min(third.z, fourth.z));
  }
  let last = velocity(destination, endFraction);
  if (particle.z < 0.0 || particle.z + deltaTime >= parameters.simulation.y ||
      first.z < 0.5 || stagesValid < 0.5 || last.z < 0.5) {
    let seed = particleIndex * 747796405u + parameters.counters.z * 2891336453u + parameters.counters.w + substep;
    let location = vec2<f32>(hash(seed), hash(seed + 1013904223u));
    let valid = velocity(location, endFraction).z > 0.5;
    particle = vec4<f32>(location, select(-1.0, select(0.0, hash(seed + 1664525u) * parameters.simulation.y, particle.w == 0.0), valid), (particle.w + 1.0) % 65536.0);
  } else {
    particle = vec4<f32>(wrapPosition(destination), particle.z + deltaTime, particle.w);
  }
  return particle;
}
@compute @workgroup_size(128)
fn main(@builtin(global_invocation_id) invocation: vec3<u32>) {
  ${t?.initialize??``}
  let particleIndex = invocation.x;
  if (particleIndex >= parameters.counters.x) {return;}
  var particle = previous[particleIndex + ${t?.previousOffset??0}u];
  for (var substep = 0u; substep < u32(parameters.temporal.z); substep++) {
    particle = advect(particle, particleIndex + ${t?.firstParticle??0}u, substep);
  }
  next[particleIndex + ${t?.nextOffset??0}u] = particle;
}
`,shaderLayout:{bindings:[{name:t?`values`:`parameters`,type:t?`read-only-storage`:`uniform`,group:0,location:0},{name:`previous`,type:`read-only-storage`,group:0,location:1},{name:`next`,type:`storage`,group:0,location:2},{name:`velocityField`,type:`texture`,group:0,location:3,sampleType:`unfilterable-float`},{name:`nextVelocityField`,type:`texture`,group:0,location:4,sampleType:`unfilterable-float`}]}})}function Sa(e){let t=Math.ceil(e.count/128);return x(i({id:e.id,resources:[{buffer:e.parameters,usage:e.parameterUsage},{buffer:e.previous,usage:`storage-read`},{buffer:e.next,usage:`storage-write`},{texture:e.field,usage:`sampled`},...e.field===e.following?[]:[{texture:e.following,usage:`sampled`}]],workload:{operation:`RungeKuttaAdvection`,commandCount:1,maximumWorkgroupCount:t,maximumInvocationCount:t*128,readByteLength:e.count*16,writeByteLength:e.count*16},compile:e.compile}),[t,1,1])}var Ca=class{pending=!1;assertIdle(){if(this.pending)throw Error(`A flow step is already pending in a graph frame`)}record(e,t,n,r,i){if(this.assertIdle(),!(e instanceof w)){let t=i(e);return r(),t}if(e.device!==t.device)throw Error(`Flow frame belongs to another device`);e.attachHistory(e=>{this.pending=!1,e&&r()}),this.pending=!0;try{return{encoding:i(e.commandEncoder),output:t,previous:n}}catch(t){throw e.fail(),t}}},wa=class{particleCount;state;uniforms;kernel;publication=new Ca;current=0;frame=0;device;field;nextField;timeRange;elapsedTime=0;timeCompensation=0;lifetime;seed;integrator;constructor(e,t,n){if(e.type!==`webgpu`)throw Error(`ScientificFlowCompute requires WebGPU`);if(this.device=e,this.field=t,this.nextField=t,this.particleCount=n.particleCount,this.lifetime=n.lifetime,this.seed=n.seed,this.integrator=n.integrator??`rk4`,!Number.isSafeInteger(this.particleCount)||this.particleCount<1||this.particleCount>1048576||!Number.isFinite(this.lifetime)||this.lifetime<=0||!Number.isInteger(this.seed)||this.seed<0||this.seed>4294967295)throw Error(`Invalid flow parameters`);let r=new Float32Array(this.particleCount*4);for(let e=0;e<this.particleCount;e++)r[4*e+2]=-1;let i=t=>e.createBuffer({id:`scientific-flow-state-`+t,byteLength:r.byteLength,usage:O.STORAGE|O.COPY_DST|O.COPY_SRC,data:r});this.state=[i(0),i(1)],this.uniforms=e.createBuffer({id:`scientific-flow-parameters`,byteLength:64,usage:O.UNIFORM|O.COPY_DST}),this.kernel=xa(e)}setTimeInterval(e,t,n){if(this.publication.assertIdle(),!n.every(Number.isFinite)||n[1]<=n[0]||e.layout!==t.layout||e.texture.width!==t.texture.width||e.texture.height!==t.texture.height||e.field.coordinates!==t.field.coordinates||e.periodicLongitude!==t.periodicLongitude||!e.field.bounds.every((e,n)=>e===t.field.bounds[n])||this.timeRange&&(n[0]!==this.time||this.remainingTime!==0))throw Error(`Invalid scientific flow interval`);if(!this.timeRange&&this.frame>0)throw Error(`Initialize time before stepping`);this.field=e,this.nextField=t,this.timeRange=[n[0],n[1]],this.elapsedTime=0,this.timeCompensation=0}get time(){return(this.timeRange?.[0]??0)+this.elapsedTime}get remainingTime(){return this.timeRange?this.timeRange[1]-this.timeRange[0]-this.elapsedTime:1/0}get maximumTimeStep(){return Math.min(1/30,.5/Math.max(this.field.maximumCellSpeed,this.nextField.maximumCellSpeed))}validateStep(e,t=1){let n=this.elapsedTime+e*t;if(!Number.isFinite(e)||e<0||e>1/30||!Number.isInteger(t)||t<1||t>4096||!Number.isFinite(n)||this.timeRange&&n>(this.timeRange[1]-this.timeRange[0])*1.000000000001)throw Error(`ScientificFlowCompute requires a bounded timestep within its interval`)}encode(e,t,n=1){let{bytes:r,publish:i}=this.prepareStep(t,n);this.uniforms.write(r),this.dispatchBound(e,{parameters:this.uniforms,previous:this.output,next:this.previous,velocityField:this.field.texture,nextVelocityField:this.nextField.texture}),i()}recordStep(e,t,n,r){let{bytes:i,publish:a}=this.prepareStep(t,n);return this.publication.record(e,this.previous,this.output,a,e=>(this.device.writeBufferViaCommandEncoder(e,this.uniforms,i),r(e)))}dispatchBound(e,t){this.kernel.dispatch(e,{x:Math.ceil(this.particleCount/128),bindings:t})}assertFrameIdle(){this.publication.assertIdle()}prepareStep(e,t){this.publication.assertIdle(),this.validateStep(e,t);let[n,r,i,a]=this.field.field.bounds,o=new ArrayBuffer(64),s=new DataView(o);[n,r,i-n,a-r,e,this.lifetime,+(this.integrator===`rk4`),0].forEach((e,t)=>s.setFloat32(t*4,e,!0)),[this.particleCount,this.field.field.coordinates===`lnglat`|(this.field.periodicLongitude?2:0)|(this.field.layout===`c-grid`?8:0),this.seed,this.frame].forEach((e,t)=>s.setUint32(32+t*4,e,!0));let c=this.timeRange?this.timeRange[1]-this.timeRange[0]:1;return[this.timeRange?this.elapsedTime/c:0,this.timeRange?Math.min(1,(this.elapsedTime+e*t)/c):0,t,0].forEach((e,t)=>s.setFloat32(48+t*4,e,!0)),{bytes:new Uint8Array(o),publish:()=>{this.current=1-this.current,this.frame=this.frame+t>>>0;let n=e*t-this.timeCompensation,r=this.elapsedTime+n;this.timeCompensation=r-this.elapsedTime-n,this.elapsedTime=r,this.timeRange&&Math.abs(this.elapsedTime-c)<=1e-12*c&&(this.elapsedTime=c,this.timeCompensation=0)}}}get output(){return this.state[this.current]}get previous(){return this.state[1-this.current]}step(e){this.validateStep(e);let t=this.device.createCommandEncoder(),n=t.beginComputePass();return this.encode(n,e),n.end(),this.device.submit(t.finish()),this.output}[C](){this.destroy()}destroy(){this.assertFrameIdle(),this.kernel.destroy(),this.uniforms.destroy();for(let e of this.state)e.destroy()}},Ta=class{currentField;fieldOptions;nextField;simulation;commandGraph;device;constructor(e,t){if(this.device=e,this.fieldOptions={bounds:t.bounds,coordinates:t.coordinates,periodicLongitude:t.periodicLongitude},!!t.nextInput!=!!t.timeRange)throw Error(`nextInput and timeRange must be supplied together`);this.currentField=new g(e,t),this.nextField=this.field;let n;try{t.nextInput&&(this.nextField=new g(e,{...t,input:t.nextInput})),n=this.simulation=new wa(e,this.field,{particleCount:t.particleCount??65536,lifetime:t.lifetime??20,seed:t.seed??1,integrator:t.integrator}),t.timeRange&&this.simulation.setTimeInterval(this.field,this.nextField,t.timeRange);let r=new u(e,{id:`scientific-flow`}),i=this.simulation.output.byteLength,a=r.importBuffer({id:`flow-previous`,byteLength:i,usage:O.STORAGE}),o=r.importBuffer({id:`flow-next`,byteLength:i,usage:O.STORAGE}),s=r.importBuffer({id:`flow-uniforms`,byteLength:64,usage:O.UNIFORM},this.simulation.uniforms),c={width:this.field.texture.width,height:this.field.texture.height,format:`rgba32float`,usage:j.SAMPLE},l=r.importTexture({id:`flow-velocity`,...c}),d=r.importTexture({id:`flow-next-velocity`,...c});r.add(Sa({id:`advect-particles`,count:this.simulation.particleCount,previous:a,next:o,parameters:s,parameterUsage:`uniform`,field:l,following:d,compile:()=>({encode:({computePass:e,getBuffer:t,getTexture:n})=>this.simulation.dispatchBound(e,{previous:t(a),next:t(o),parameters:t(s),velocityField:n(l),nextVelocityField:n(d)})})})),this.commandGraph=r.compile()}catch(e){throw n?.destroy(),this.field.destroy(),this.nextField.destroy(),e}}encode(e,t){this.simulation.encode(e,t)}step(e){return this.submitStep(e,1)}record(e,t,n=1){return this.simulation.recordStep(e,t,n,e=>this.commandGraph.encode(e,{parameters:void 0,textures:{"flow-velocity":this.field.texture,"flow-next-velocity":this.nextField.texture},buffers:{"flow-previous":this.output,"flow-next":this.previous}}))}get field(){return this.currentField}get time(){return this.simulation.time}get maximumTimeStep(){return this.simulation.maximumTimeStep}get remainingTime(){return this.simulation.remainingTime}advance(e){let t=Math.max(1,Math.ceil(e/this.simulation.maximumTimeStep));return this.submitStep(e/t,t)}submitStep(e,t){try{var n=si();let r=n.u(new w(this.device.createCommandEncoder()));return this.record(r,e,t),r.submit(),r.complete(),this.output}catch(e){n.e=e}finally{n.d()}}setNextSnapshot(e,t){if(this.simulation.assertFrameIdle(),this.nextField===this.field)throw Error(`A temporal field pair is required`);let n=new g(this.device,{input:e,...this.fieldOptions});try{this.simulation.setTimeInterval(this.nextField,n,[this.time,t])}catch(e){throw n.destroy(),e}this.field.destroy(),this.currentField=this.nextField,this.nextField=n}get output(){return this.simulation.output}get previous(){return this.simulation.previous}[C](){this.destroy()}destroy(){this.simulation.assertFrameIdle(),this.commandGraph.destroy(),this.simulation.destroy(),this.field.destroy(),this.nextField.destroy()}},X=class{texture;maximumSpeed;constructor(e,t){let[n,r]=t.shape;N(e.type===`webgpu`),N(Number.isInteger(r)&&Number.isInteger(n)&&r>=3&&n>=3),N(r<=e.limits.maxTextureDimension2D&&n<=e.limits.maxTextureDimension2D),N(r*n<=4194304&&t.velocity.length===r*n*3);let i=new Float32Array(r*n*4),a=0;for(let e=0;e<r*n;e++){let n=t.velocity[e*3],r=t.velocity[e*3+1],o=t.velocity[e*3+2];N(Number.isFinite(n)&&Number.isFinite(r)&&Number.isFinite(o)),i.set([n,r,o,1],e*4),a=Math.max(a,Math.hypot(n,r,o))}let o=Math.max(1,a)*1e-6;for(let e=0;e<n;e++)for(let i=0;i<r;i++)if(!(i!==r-1&&e!==0&&e!==n-1))for(let n=0;n<3;n++)N(Math.abs(t.velocity[(e*r+i)*3+n]-t.velocity[e*r*3+n])<=o);this.maximumSpeed=a,this.texture=e.createTexture({id:`spherical-flow-field`,width:r,height:n,format:`rgba32float`,data:i,usage:j.SAMPLE|j.COPY_DST})}[C](){this.destroy()}destroy(){this.texture.destroy()}},Ea=`
const PI: f32 = 3.141592653589793;
fn sampleSnapshot(field: texture_2d<f32>, position: vec3f) -> vec3f {
  // Longitude is immaterial at an exact pole: all samples there are identical.
  var longitude = 0.0;
  if (dot(position.xy, position.xy) > 1e-20) {longitude = atan2(position.y, position.x);}
  let coordinates = vec2f(fract(longitude / (2.0 * PI) + 0.5), 0.5 + atan2(position.z, length(position.xy)) / PI);
  let dimensions = vec2i(textureDimensions(field));
  let grid = coordinates * vec2f(dimensions - 1);
  let lower = vec2i(floor(grid));
  let upper = min(lower + 1, dimensions - 1);
  let fraction = fract(grid);
  return mix(mix(textureLoad(field, lower, 0).xyz, textureLoad(field, vec2i(upper.x, lower.y), 0).xyz, fraction.x),
    mix(textureLoad(field, vec2i(lower.x, upper.y), 0).xyz, textureLoad(field, upper, 0).xyz, fraction.x), fraction.y);
}
`,Da=`
struct Parameters {integration: vec4f, counts: vec4u};
@group(0) @binding(0) var<uniform> parameters: Parameters;
@group(0) @binding(1) var<storage, read> previous: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> next: array<vec4f>;
@group(0) @binding(3) var velocityField: texture_2d<f32>;
@group(0) @binding(4) var nextVelocityField: texture_2d<f32>;
${Ea}
fn derivative(position: vec3f, fraction: f32) -> vec3f {
  let normal = normalize(position);
  let velocity = mix(sampleSnapshot(velocityField, normal), sampleSnapshot(nextVelocityField, normal), fraction);
  return (velocity - dot(velocity, normal) * normal) * parameters.integration.y;
}
@compute @workgroup_size(128)
fn main(@builtin(global_invocation_id) invocation: vec3u) {
  let index = invocation.x;
  if (index >= parameters.counts.x) {return;}
  let initial = previous[index];
  var position = initial.xyz;
  let deltaTime = parameters.integration.x;
  for (var substep = 0u; substep < parameters.counts.y; substep++) {
    let start = mix(parameters.integration.z, parameters.integration.w, f32(substep) / f32(parameters.counts.y));
    let middle = mix(parameters.integration.z, parameters.integration.w, (f32(substep) + 0.5) / f32(parameters.counts.y));
    let end = mix(parameters.integration.z, parameters.integration.w, f32(substep + 1u) / f32(parameters.counts.y));
    let first = derivative(position, start);
    let second = derivative(position + first * deltaTime * 0.5, middle);
    if (parameters.counts.z == 4u) {
      let third = derivative(position + second * deltaTime * 0.5, middle);
      let fourth = derivative(position + third * deltaTime, end);
      position = normalize(position + (first + 2.0 * second + 2.0 * third + fourth) * deltaTime / 6.0);
    } else {position = normalize(position + second * deltaTime);}
  }
  next[index] = vec4f(position, initial.w + deltaTime * f32(parameters.counts.y));
}
`,Oa=class{particleCount;radius;integrator;commandGraph;device;states;uniforms;kernel;stepLimit;currentField;nextField;current=0;publication=new Ca;interval;elapsed=0;compensation=0;constructor(e,t){N(e.type===`webgpu`),N(Number.isFinite(t.radius)&&t.radius>0),N(t.positions.length>0&&t.positions.length%3==0),N(!!t.nextInput==!!t.timeRange),t.timeRange&&N(t.timeRange.every(Number.isFinite)&&t.timeRange[1]>t.timeRange[0]),this.device=e,this.radius=t.radius,this.particleCount=t.positions.length/3,this.integrator=t.integrator??`rk4`,this.stepLimit=t.maximumTimeStep,N(Number.isFinite(this.stepLimit)&&this.stepLimit>0),N(this.particleCount<=1048576&&this.particleCount*16<=e.limits.maxStorageBufferBindingSize),this.interval=t.timeRange?[...t.timeRange]:void 0;let n=new Float32Array(this.particleCount*4);for(let e=0;e<this.particleCount;e++){let r=t.positions[e*3],i=t.positions[e*3+1],a=t.positions[e*3+2],o=Math.hypot(r,i,a);N(Number.isFinite(o)&&o>0),n.set([r/o,i/o,a/o,0],e*4)}let r=[],i=e=>(r.push(e),e);try{this.currentField=i(new X(e,t.input)),this.nextField=t.nextInput?i(new X(e,t.nextInput)):this.currentField,N(this.currentField.texture.width===this.nextField.texture.width&&this.currentField.texture.height===this.nextField.texture.height),this.states=[0,1].map(t=>i(e.createBuffer({id:`spherical-particles-${t}`,data:n,usage:O.STORAGE|O.COPY_SRC|O.COPY_DST}))),this.uniforms=i(e.createBuffer({id:`spherical-parameters`,byteLength:32,usage:O.UNIFORM|O.COPY_DST})),this.kernel=i(new o(e,{id:`spherical-advection`,source:Da,shaderLayout:{bindings:[{name:`parameters`,type:`uniform`,group:0,location:0},{name:`previous`,type:`read-only-storage`,group:0,location:1},{name:`next`,type:`storage`,group:0,location:2},{name:`velocityField`,type:`texture`,group:0,location:3,sampleType:`unfilterable-float`},{name:`nextVelocityField`,type:`texture`,group:0,location:4,sampleType:`unfilterable-float`}]}}));let r=new u(e,{id:`spherical-flow`}),a=r.importBuffer({id:`sphere-previous`,byteLength:n.byteLength,usage:O.STORAGE}),s=r.importBuffer({id:`sphere-next`,byteLength:n.byteLength,usage:O.STORAGE}),c=r.importBuffer({id:`sphere-uniforms`,byteLength:32,usage:O.UNIFORM},this.uniforms),l={width:this.currentField.texture.width,height:this.currentField.texture.height,format:`rgba32float`,usage:j.SAMPLE},d=r.importTexture({id:`sphere-field`,...l}),f=r.importTexture({id:`sphere-next-field`,...l});r.addComputePass({id:`advect-sphere`,resources:[{buffer:a,usage:`storage-read`},{buffer:s,usage:`storage-write`},{buffer:c,usage:`uniform`},{texture:d,usage:`sampled`},{texture:f,usage:`sampled`}],workload:{operation:`SphericalRungeKutta`,commandCount:1,maximumWorkgroupCount:Math.ceil(this.particleCount/128),maximumInvocationCount:Math.ceil(this.particleCount/128)*128,readByteLength:n.byteLength,writeByteLength:n.byteLength},compile:()=>({encode:({computePass:e,getBuffer:t,getTexture:n})=>this.kernel.dispatch(e,{x:Math.ceil(this.particleCount/128),bindings:{parameters:t(c),previous:t(a),next:t(s),velocityField:n(d),nextVelocityField:n(f)}})})}),this.commandGraph=i(r.compile())}catch(e){for(let e of r.reverse())e.destroy();throw e}}get output(){return this.states[this.current]}get previous(){return this.states[1-this.current]}get time(){return(this.interval?.[0]??0)+this.elapsed}get remainingTime(){return this.interval?this.interval[1]-this.interval[0]-this.elapsed:1/0}get maximumTimeStep(){let e=Math.min(Math.PI/(this.currentField.texture.height-1),2*Math.PI/(this.currentField.texture.width-1));return Math.min(this.stepLimit,.5*e*this.radius/Math.max(this.currentField.maximumSpeed,this.nextField.maximumSpeed))}record(e,t,n=1){this.publication.assertIdle(),N(Number.isFinite(t)&&t>=0&&t<=this.maximumTimeStep*1.000000000001),N(Number.isInteger(n)&&n>=1&&n<=4096);let r=t*n;N(Number.isFinite(r)&&r<=this.remainingTime*1.000000000001);let i=this.interval?this.interval[1]-this.interval[0]:1,a=new ArrayBuffer(32),o=new DataView(a);return[t,1/this.radius,this.interval?this.elapsed/i:0,this.interval?Math.min(1,(this.elapsed+r)/i):0].forEach((e,t)=>o.setFloat32(t*4,e,!0)),[this.particleCount,n,this.integrator===`rk4`?4:2,0].forEach((e,t)=>o.setUint32(16+t*4,e,!0)),this.publication.record(e,this.previous,this.output,()=>{this.current=1-this.current;let e=r-this.compensation,t=this.elapsed+e;this.compensation=t-this.elapsed-e,this.elapsed=t,this.interval&&Math.abs(this.elapsed-i)<=1e-12*i&&(this.elapsed=i,this.compensation=0)},e=>(this.device.writeBufferViaCommandEncoder(e,this.uniforms,new Uint8Array(a)),this.commandGraph.encode(e,{parameters:void 0,buffers:{"sphere-previous":this.output,"sphere-next":this.previous},textures:{"sphere-field":this.currentField.texture,"sphere-next-field":this.nextField.texture}})))}advance(e){N(Number.isFinite(e)&&e>=0&&e<=this.remainingTime*1.000000000001);let t=Math.min(e,this.remainingTime),n=Math.max(1,Math.ceil(t/this.maximumTimeStep));N(Number.isSafeInteger(n));let r=t/n;for(let e=0;e<n;)try{var i=si();let t=Math.min(4096,n-e),a=i.u(new w(this.device.createCommandEncoder()));this.record(a,Math.min(r,this.remainingTime/t),t),a.submit(),e+=t}catch(e){i.e=e}finally{i.d()}return this.output}setNextSnapshot(e,t){this.publication.assertIdle(),N(this.interval&&this.remainingTime===0&&Number.isFinite(t)&&t>this.time);let n=new X(this.device,e);(n.texture.width!==this.currentField.texture.width||n.texture.height!==this.currentField.texture.height)&&(n.destroy(),N(!1));let r=this.time;this.currentField.destroy(),this.currentField=this.nextField,this.nextField=n,this.interval=[r,t],this.elapsed=0,this.compensation=0}[C](){this.destroy()}destroy(){this.publication.assertIdle(),this.commandGraph.destroy(),this.kernel.destroy(),this.uniforms.destroy();for(let e of this.states)e.destroy();this.currentField.destroy(),this.nextField!==this.currentField&&this.nextField.destroy()}};function ka(e){return`
struct Parameters {integration: vec4f, limits: vec4f, temporal: vec4f, counters: vec4u};
@group(0) @binding(0) var<uniform> parameters: Parameters;
@group(0) @binding(1) var<storage, read_write> particles: array<vec4f>;
${e?``:`@group(0) @binding(2) var<storage, read_write> previous: array<vec4f>;`}
@group(0) @binding(3) var velocityField: texture_2d<f32>;
@group(0) @binding(4) var nextVelocityField: texture_2d<f32>;
@group(0) @binding(5) var<storage, read_write> diagnostics: array<vec4f>;
@group(0) @binding(6) var<storage, read_write> statistics: array<atomic<u32>>;
${e?`
@group(0) @binding(7) var<storage, read> activeIndices: array<u32>;
@group(0) @binding(8) var<storage, read_write> survivorIndices: array<atomic<u32>>;
@group(0) @binding(9) var<storage, read_write> survivorArguments: array<atomic<u32>>;
`:``}
${Ea}
fn fraction(elapsed: f32) -> f32 {
  return mix(parameters.temporal.x, parameters.temporal.y, clamp(elapsed / max(parameters.temporal.z, 1e-30), 0.0, 1.0));
}
fn derivative(position: vec3f, fraction: f32) -> vec3f {
  let normal = normalize(position);
  let sampled = mix(sampleSnapshot(velocityField, normal), sampleSnapshot(nextVelocityField, normal), fraction);
  return (sampled - dot(sampled, normal) * normal) / parameters.integration.x;
}
struct Trial {position: vec3f, error: f32};
fn trial(position: vec3f, elapsed: f32, deltaTime: f32) -> Trial {
  let first = derivative(position, fraction(elapsed));
  let second = derivative(position + deltaTime * first.xyz / 4.0, fraction(elapsed + deltaTime / 4.0));
  let third = derivative(position + deltaTime * (3.0/32.0 * first.xyz + 9.0/32.0 * second.xyz), fraction(elapsed + 3.0/8.0 * deltaTime));
  let fourth = derivative(position + deltaTime * (1932.0/2197.0 * first.xyz - 7200.0/2197.0 * second.xyz + 7296.0/2197.0 * third.xyz), fraction(elapsed + 12.0/13.0 * deltaTime));
  let fifth = derivative(position + deltaTime * (439.0/216.0 * first.xyz - 8.0 * second.xyz + 3680.0/513.0 * third.xyz - 845.0/4104.0 * fourth.xyz), fraction(elapsed + deltaTime));
  let sixth = derivative(position + deltaTime * (-8.0/27.0 * first.xyz + 2.0 * second.xyz - 3544.0/2565.0 * third.xyz + 1859.0/4104.0 * fourth.xyz - 11.0/40.0 * fifth.xyz), fraction(elapsed + deltaTime / 2.0));
  let lower = deltaTime * (25.0/216.0 * first.xyz + 1408.0/2565.0 * third.xyz + 2197.0/4104.0 * fourth.xyz - fifth.xyz / 5.0);
  let higher = deltaTime * (16.0/135.0 * first.xyz + 6656.0/12825.0 * third.xyz + 28561.0/56430.0 * fourth.xyz - 9.0/50.0 * fifth.xyz + 2.0/55.0 * sixth.xyz);
  let candidate = normalize(position + higher);
  let reference = normalize(position + lower);
  return Trial(candidate, length(candidate - reference) * parameters.integration.x);
}
@compute @workgroup_size(128)
fn main(@builtin(global_invocation_id) invocation: vec3u) {
  ${e?`
  if (invocation.x >= activeIndices[0]) {return;}
  let index = activeIndices[invocation.x + 1u];
  `:`
  let index = invocation.x;
  if (index >= parameters.counters.x) {return;}
  `}
  var particle = particles[index];
  ${e?``:`if (parameters.counters.w != 0u) {previous[index] = particle;}`}
  var state = diagnostics[index];
  if (parameters.counters.z != 0u) {state.x = 0.0;}
  let startingAge = particle.w;
  let startingElapsed = state.x;
  var accepted = 0u;
  var rejected = 0u;
  for (var attempt = 0u; attempt < parameters.counters.y; attempt++) {
    if (state.z != 0.0 || state.x >= parameters.temporal.z) {break;}
    if (particle.w >= parameters.limits.x) {state.z = 1.0; break;}
    let remaining = parameters.temporal.z - state.x;
    let remainingLife = parameters.limits.x - particle.w;
    let proposed = min(state.y, parameters.integration.w);
    let deltaTime = min(proposed, min(remaining, remainingLife));
    let tail = state.x > 0.0 && deltaTime == remaining;
    if (!(deltaTime > 0.0) || !(state.x + deltaTime > state.x) ||
        (!(particle.w + deltaTime > particle.w) && !tail)) {state.z = 5.0; break;}
    let candidate = trial(particle.xyz, state.x, deltaTime);
    if (!(candidate.error >= 0.0) || !(candidate.error <= 3.402823e38) ||
        !(dot(candidate.position, candidate.position) > 0.5)) {state.z = 5.0; break;}
    if (candidate.error > parameters.integration.y) {
      rejected++;
      if (deltaTime <= parameters.integration.z) {state.z = 4.0; break;}
      state.y = max(parameters.integration.z, deltaTime * 0.5);
      continue;
    }
    state.x = select(state.x + deltaTime, parameters.temporal.z, deltaTime == remaining);
    particle = vec4f(candidate.position, startingAge + (state.x - startingElapsed));
    state.w = deltaTime;
    state.y = select(min(parameters.integration.w, select(deltaTime, deltaTime * 2.0,
      candidate.error < parameters.integration.y * 0.1)), proposed, deltaTime < proposed);
    accepted++;
    if (deltaTime == remainingLife) {particle.w = parameters.limits.x; state.z = 1.0;}
  }
  particles[index] = particle;
  diagnostics[index] = state;
  ${e?`
  if (state.z != 0.0) {
    atomicSub(&statistics[0], 1u);
    atomicAdd(&statistics[u32(state.z)], 1u);
  } else if (state.x < parameters.temporal.z) {
    let slot = atomicAdd(&survivorIndices[0], 1u);
    atomicStore(&survivorIndices[slot + 1u], index);
    atomicMax(&survivorArguments[0], slot / 128u + 1u);
  }
  `:`atomicAdd(&statistics[u32(state.z)], 1u);`}
  if (state.z == 0.0 && state.x < parameters.temporal.z) {atomicAdd(&statistics[6], 1u);}
  atomicAdd(&statistics[7], accepted);
  atomicAdd(&statistics[8], rejected);
}
`}var Z=class{particleCount;radius;output;previous;diagnostics;commandGraph;device;options;currentField;nextField;interval;elapsed=0;compensation=0;pendingDuration;busy=!1;unavailable=!1;destroyed=!1;dispatchIndex=0;uniforms;batchUniforms;batchStatistics;statistics;emptyStatistics;kernel;activeIndices;dispatchArguments;emptyDispatchArguments;schedulingKernel;survivorIndices;survivorArguments;queueCursor=0;initializeQueue=!1;capturePrevious=!1;queries;constructor(e,t){N(e.type===`webgpu`),this.device=e;let n=t.dispatchesPerReadback??1;N(Number.isInteger(n)&&n>=1&&n<=32),this.options={tolerance:t.tolerance,maximumTimeStep:t.maximumTimeStep,minimumTimeStep:t.minimumTimeStep??1e-4,initialTimeStep:t.initialTimeStep??t.maximumTimeStep,lifetime:t.lifetime??1e30,maximumAttempts:t.maximumAttempts??32},N([t.radius,t.tolerance,t.maximumTimeStep,this.options.minimumTimeStep,this.options.initialTimeStep,this.options.lifetime].every(e=>Number.isFinite(Math.fround(e))&&Math.fround(e)>0)),N(this.options.minimumTimeStep<=this.options.initialTimeStep&&this.options.initialTimeStep<=t.maximumTimeStep),N(Number.isInteger(this.options.maximumAttempts)&&this.options.maximumAttempts>=1&&this.options.maximumAttempts<=256),this.radius=t.radius,this.particleCount=t.positions.length/3,N(Number.isInteger(this.particleCount)&&this.particleCount>0&&this.particleCount<=1048576&&this.particleCount*16<=e.limits.maxStorageBufferBindingSize),N(!!t.nextInput==!!t.timeRange),t.timeRange&&(N(t.timeRange.every(Number.isFinite)&&t.timeRange[1]>t.timeRange[0]&&Number.isFinite(t.timeRange[1]-t.timeRange[0])),this.interval=[...t.timeRange]);let r=[],i=e=>(r.push(e),e);try{this.currentField=i(new X(e,t.input)),this.nextField=t.nextInput?i(new X(e,t.nextInput)):this.currentField,this.validateField(this.nextField);let r=new Float32Array(this.particleCount*4),a=new Float32Array(r.length);for(let e=0;e<this.particleCount;e++){let n=Math.hypot(t.positions[e*3],t.positions[e*3+1],t.positions[e*3+2]);N(Number.isFinite(n)&&n>0),r.set([t.positions[e*3]/n,t.positions[e*3+1]/n,t.positions[e*3+2]/n,0],e*4),a[e*4+1]=this.options.initialTimeStep}let s=(t,n)=>i(e.createBuffer({id:t,data:n,usage:O.STORAGE|O.COPY_SRC|O.COPY_DST}));this.output=s(`spherical-tracer-particles`,r),this.previous=s(`spherical-tracer-previous`,r),this.diagnostics=s(`spherical-tracer-diagnostics`,a),this.statistics=s(`spherical-tracer-statistics`,new Uint32Array(9)),this.emptyStatistics=s(`spherical-tracer-empty-statistics`,new Uint32Array(9)),this.batchUniforms=Array.from({length:n},(t,n)=>i(e.createBuffer({id:`spherical-tracer-parameters-${n}`,byteLength:64,usage:O.UNIFORM|O.COPY_DST}))),this.uniforms=this.batchUniforms[0],this.batchStatistics=i(e.createBuffer({id:`spherical-tracer-batch-statistics`,byteLength:(t.scheduling===`persistent`?44:36)*n,usage:O.COPY_DST|O.COPY_SRC})),t.scheduling===`persistent`&&(this.activeIndices=i(e.createBuffer({id:`spherical-tracer-active-indices`,byteLength:(this.particleCount+1)*4,usage:O.STORAGE|O.COPY_SRC|O.COPY_DST})),this.dispatchArguments=i(e.createBuffer({id:`spherical-tracer-dispatch-arguments`,byteLength:12,usage:O.STORAGE|O.INDIRECT|O.COPY_SRC|O.COPY_DST})),this.emptyDispatchArguments=s(`spherical-tracer-empty-dispatch`,new Uint32Array([0,1,1])),t.scheduling===`persistent`&&(this.survivorIndices=i(e.createBuffer({id:`spherical-tracer-survivor-indices`,byteLength:this.activeIndices.byteLength,usage:this.activeIndices.usage})),this.survivorArguments=i(e.createBuffer({id:`spherical-tracer-survivor-arguments`,byteLength:12,usage:this.dispatchArguments.usage}))),this.schedulingKernel=i(new o(e,{id:`spherical-tracer-schedule`,source:c(!0,!0),shaderLayout:{bindings:[{name:`parameters`,type:`uniform`,group:0,location:0},{name:`particles`,type:`read-only-storage`,group:0,location:1},{name:`previous`,type:`storage`,group:0,location:2},{name:`diagnostics`,type:`storage`,group:0,location:3},{name:`statistics`,type:`storage`,group:0,location:4},{name:`activeIndices`,type:`storage`,group:0,location:5},{name:`dispatchArguments`,type:`storage`,group:0,location:6}]}}))),this.kernel=i(new o(e,{id:`spherical-tracer-rk45`,source:ka(!!this.survivorIndices),shaderLayout:{bindings:[{name:`parameters`,type:`uniform`,group:0,location:0},{name:`particles`,type:`storage`,group:0,location:1},...this.survivorIndices?[]:[{name:`previous`,type:`storage`,group:0,location:2}],{name:`velocityField`,type:`texture`,group:0,location:3,sampleType:`unfilterable-float`},{name:`nextVelocityField`,type:`texture`,group:0,location:4,sampleType:`unfilterable-float`},{name:`diagnostics`,type:`storage`,group:0,location:5},{name:`statistics`,type:`storage`,group:0,location:6},...this.survivorIndices?[{name:`activeIndices`,type:`read-only-storage`,group:0,location:7},{name:`survivorIndices`,type:`storage`,group:0,location:8},{name:`survivorArguments`,type:`storage`,group:0,location:9}]:[]]}})),this.commandGraph=i(this.makeCommandGraph()),e.features.has(`timestamp-query`)&&(this.queries=i(e.createQuerySet({type:`timestamp`,count:(this.survivorIndices?4:2)*n})))}catch(e){for(let e of r.reverse())e.destroy();throw e}}get time(){return(this.interval?.[0]??0)+this.elapsed}get remainingTime(){return this.interval?this.interval[1]-this.interval[0]-this.elapsed:1/0}get hasPendingWork(){return this.pendingDuration!==void 0}async advance(e){return N(!this.unavailable&&!this.busy&&!this.hasPendingWork),N(Number.isFinite(e)&&e>=0&&e<=this.remainingTime&&Number.isFinite(Math.fround(e))&&(e===0||Math.fround(e)>0)),this.pendingDuration=e,this.dispatch(!0)}async continue(){return N(!this.unavailable&&!this.busy&&this.hasPendingWork),this.dispatch(!1)}setNextSnapshot(e,t){N(!this.unavailable&&!this.busy&&!this.hasPendingWork&&this.interval&&this.remainingTime===0),N(Number.isFinite(t)&&t>this.time&&Number.isFinite(t-this.time));let n=new X(this.device,e);try{this.validateField(n)}catch(e){throw n.destroy(),e}let r=this.time;this.currentField.destroy(),this.currentField=this.nextField,this.nextField=n,this.interval=[r,t],this.elapsed=0,this.compensation=0}[C](){this.destroy()}destroy(){if(N(!this.busy),!this.destroyed){this.destroyed=!0,this.unavailable=!0,this.commandGraph.destroy(),this.kernel.destroy(),this.queries?.destroy();for(let e of[this.output,this.previous,this.diagnostics,...this.batchUniforms,this.batchStatistics,this.statistics,this.emptyStatistics])e.destroy();this.schedulingKernel?.destroy(),this.activeIndices?.destroy(),this.dispatchArguments?.destroy(),this.survivorIndices?.destroy(),this.survivorArguments?.destroy(),this.emptyDispatchArguments?.destroy(),this.currentField.destroy(),this.nextField!==this.currentField&&this.nextField.destroy()}}validateField(e){N(e.texture.width===this.currentField.texture.width&&e.texture.height===this.currentField.texture.height)}makeCommandGraph(){if(this.survivorIndices)return this.makePersistentCommandGraph();let e=new u(this.device,{id:`spherical-flow-rk45`}),t=t=>e.importBuffer({id:t.id,byteLength:t.byteLength,usage:t.usage},t),n={parameters:t(this.uniforms),particles:t(this.output),previous:t(this.previous),diagnostics:t(this.diagnostics),statistics:t(this.statistics)},r=t(this.emptyStatistics),i={width:this.currentField.texture.width,height:this.currentField.texture.height,format:`rgba32float`,usage:j.SAMPLE},a=e.importTexture({id:`spherical-tracer-field`,...i}),o=e.importTexture({id:`spherical-tracer-next-field`,...i});return e.addCopyPass({id:`reset-spherical-counters`,resources:[{buffer:r,usage:`copy-source`},{buffer:n.statistics,usage:`copy-destination`}],workload:{operation:`ResetSphericalCounters`,commandCount:1,readByteLength:36,writeByteLength:36},compile:()=>({encode:({commandEncoder:e,getBuffer:t})=>e.copyBufferToBuffer({sourceBuffer:t(r),destinationBuffer:t(n.statistics),size:36})})}),e.addComputePass({id:`trace-sphere-rk45`,description:`Bounded adaptive Cartesian sphere stages and physical chord-error control.`,resources:[{buffer:n.parameters,usage:`uniform`},{buffer:n.particles,usage:`storage-read-write`},{buffer:n.previous,usage:`storage-write`},{buffer:n.diagnostics,usage:`storage-read-write`},{buffer:n.statistics,usage:`storage-read-write`},{texture:a,usage:`sampled`},{texture:o,usage:`sampled`}],workload:{operation:`AdaptiveSphericalAdvection`,commandCount:1,maximumWorkgroupCount:Math.ceil(this.particleCount/128),maximumInvocationCount:Math.ceil(this.particleCount/128)*128},compile:()=>({encode:({computePass:e,getBuffer:t,getTexture:r})=>this.kernel.dispatch(e,{x:Math.ceil(this.particleCount/128),bindings:{parameters:t(n.parameters),particles:t(n.particles),previous:t(n.previous),diagnostics:t(n.diagnostics),statistics:t(n.statistics),velocityField:r(a),nextVelocityField:r(o)}})})}),e.compile()}makePersistentCommandGraph(){let e=new u(this.device,{id:`spherical-flow-persistent-rk45`}),t=t=>e.importBuffer({id:t.id,byteLength:t.byteLength,usage:t.usage},t),n=t(this.output),r=t(this.previous),i=t(this.diagnostics),a=t(this.statistics),o=t(this.emptyStatistics),s=t(this.uniforms),c=t(this.activeIndices),l=t(this.dispatchArguments),d=t(this.survivorIndices),f=t(this.survivorArguments),p=t(this.emptyDispatchArguments),m={width:this.currentField.texture.width,height:this.currentField.texture.height,format:`rgba32float`,usage:j.SAMPLE},h=e.importTexture({id:`spherical-tracer-field`,...m}),g=e.importTexture({id:`spherical-tracer-next-field`,...m});return e.addCopyPass({id:`prepare-survivor-dispatch`,description:`Reset only transient counters and next queue; capture previous once per call and initialize the input queue once per horizon.`,resources:[{buffer:n,usage:`copy-source`},{buffer:r,usage:`copy-destination`},{buffer:o,usage:`copy-source`},{buffer:a,usage:`copy-destination`},{buffer:p,usage:`copy-source`},...[c,l,d,f].map(e=>({buffer:e,usage:`copy-destination`}))],workload:{operation:`PrepareSurvivorDispatch`,commandCount:6,readByteLength:this.output.byteLength+68,writeByteLength:this.output.byteLength+68},compile:()=>({encode:({commandEncoder:e,getBuffer:t})=>{this.capturePrevious&&e.copyBufferToBuffer({sourceBuffer:t(n),destinationBuffer:t(r),size:this.output.byteLength}),e.copyBufferToBuffer({sourceBuffer:t(o),destinationBuffer:t(a),destinationOffset:this.initializeQueue?0:24,size:this.initializeQueue?36:12}),e.copyBufferToBuffer({sourceBuffer:t(p),destinationBuffer:t(d),size:4}),e.copyBufferToBuffer({sourceBuffer:t(p),destinationBuffer:t(f),size:12}),this.initializeQueue&&(e.copyBufferToBuffer({sourceBuffer:t(p),destinationBuffer:t(c),size:4}),e.copyBufferToBuffer({sourceBuffer:t(p),destinationBuffer:t(l),size:12}))}})}),e.addComputePass({id:`initialize-survivor-queue`,description:`Scan stable slots only when a new horizon starts; continuations skip this pass.`,condition:{id:`new-trace-horizon`,source:`cpu`,evaluate:()=>this.initializeQueue},resources:[{buffer:s,usage:`uniform`},{buffer:n,usage:`storage-read`},{buffer:r,usage:`storage-write`},{buffer:i,usage:`storage-read-write`},{buffer:a,usage:`storage-read-write`},{buffer:c,usage:`storage-read-write`},{buffer:l,usage:`storage-read-write`}],workload:{operation:`InitializeSurvivorQueue`,commandCount:1,maximumWorkgroupCount:Math.ceil(this.particleCount/128),maximumInvocationCount:Math.ceil(this.particleCount/128)*128},compile:()=>({encode:({computePass:e,getBuffer:t})=>this.schedulingKernel.dispatch(e,{x:Math.ceil(this.particleCount/128),bindings:{parameters:t(s),particles:t(n),previous:t(r),diagnostics:t(i),statistics:t(a),activeIndices:t(c),dispatchArguments:t(l)}})})}),e.addComputePass({id:`trace-survivors-rk45`,description:`Integrate queued stable IDs, update status transitions and append unfinished survivors for the next dispatch.`,resources:[{buffer:s,usage:`uniform`},{buffer:n,usage:`storage-read-write`},{buffer:i,usage:`storage-read-write`},{buffer:a,usage:`storage-read-write`},{buffer:c,usage:`storage-read`},{buffer:l,usage:`indirect`},{buffer:d,usage:`storage-read-write`},{buffer:f,usage:`storage-read-write`},{texture:h,usage:`sampled`},{texture:g,usage:`sampled`}],workload:{operation:`AdaptiveSurvivorAdvection`,commandCount:1,maximumWorkgroupCount:Math.ceil(this.particleCount/128),maximumInvocationCount:Math.ceil(this.particleCount/128)*128},compile:()=>({encode:({computePass:e,getBuffer:t,getTexture:r})=>this.kernel.dispatchIndirect(e,{indirectBuffer:t(l),bindings:{parameters:t(s),particles:t(n),diagnostics:t(i),statistics:t(a),activeIndices:t(c),survivorIndices:t(d),survivorArguments:t(f),velocityField:r(h),nextVelocityField:r(g)}})})}),e.compile()}async dispatch(e){this.busy=!0;try{let t=this.pendingDuration,n=this.interval?this.interval[1]-this.interval[0]:1,r=Math.min(Math.PI/(this.currentField.texture.height-1),2*Math.PI/(this.currentField.texture.width-1)),i=Math.min(this.options.maximumTimeStep,.5*r*this.radius/Math.max(this.currentField.maximumSpeed,this.nextField.maximumSpeed)),a=new ArrayBuffer(64),o=new DataView(a);[this.radius,this.options.tolerance,this.options.minimumTimeStep,i,this.options.lifetime,0,0,0,this.interval?this.elapsed/n:0,this.interval?Math.min(1,(this.elapsed+t)/n):0,t,0].forEach((e,t)=>o.setFloat32(t*4,e,!0)),o.setUint32(48,this.particleCount,!0),o.setUint32(52,this.options.maximumAttempts,!0);let s=this.device.createCommandEncoder({timeProfilingQuerySet:this.queries}),c=this.batchStatistics.byteLength/this.batchUniforms.length,l=this.batchUniforms.map((t,n)=>{this.initializeQueue=e&&n===0,this.capturePrevious=n===0;let r=this.survivorIndices&&this.survivorArguments?{[this.activeIndices.id]:this.queueCursor?this.survivorIndices:this.activeIndices,[this.survivorIndices.id]:this.queueCursor?this.activeIndices:this.survivorIndices,[this.dispatchArguments.id]:this.queueCursor?this.survivorArguments:this.dispatchArguments,[this.survivorArguments.id]:this.queueCursor?this.dispatchArguments:this.survivorArguments}:{};o.setUint32(56,e&&n===0?1:0,!0),o.setUint32(60,+(n===0),!0),t.write(new Uint8Array(a));let i=this.commandGraph.encode(s,{parameters:void 0,buffers:{[this.uniforms.id]:t,...r},textures:{"spherical-tracer-field":this.currentField.texture,"spherical-tracer-next-field":this.nextField.texture}});return s.copyBufferToBuffer({sourceBuffer:this.statistics,destinationBuffer:this.batchStatistics,destinationOffset:n*c,size:36}),this.activeIndices&&this.dispatchArguments&&(s.copyBufferToBuffer({sourceBuffer:this.queueCursor&&this.survivorIndices?this.survivorIndices:this.activeIndices,destinationBuffer:this.batchStatistics,destinationOffset:n*c+36,size:4}),s.copyBufferToBuffer({sourceBuffer:this.queueCursor&&this.survivorArguments?this.survivorArguments:this.dispatchArguments,destinationBuffer:this.batchStatistics,destinationOffset:n*c+40,size:4})),this.survivorIndices&&(this.queueCursor=1-this.queueCursor),i});this.device.submit(s.finish()),this.dispatchIndex+=l.length;let u=await this.batchStatistics.readAsync(),d=new Uint32Array(u.buffer,u.byteOffset,this.batchStatistics.byteLength/4),f=d.subarray(d.length-c/4),p=0,m=0,h=0,g=0;for(let e=0;e<d.length;e+=c/4)p+=d[e+7],m+=d[e+8],h+=this.survivorIndices?d[e+9]:this.particleCount,g+=this.survivorIndices?d[e+10]:Math.ceil(this.particleCount/128);let _=await Promise.all(l.map(e=>e.readTimings())),v=_.every(e=>e.gpuTimeMilliseconds!==void 0)?_.reduce((e,t)=>e+t.gpuTimeMilliseconds,0):void 0,y=this.time+t,b=f[6]===0;if(b){let e=t-this.compensation,r=this.elapsed+e;this.compensation=r-this.elapsed-e,this.elapsed=r,this.interval&&Math.abs(this.elapsed-n)<=n*1e-12&&(this.elapsed=n,this.compensation=0),this.pendingDuration=void 0}return{encoding:l[l.length-1],encodings:l,dispatchCount:l.length,dispatchIndex:this.dispatchIndex,counterReadbackBytes:this.batchStatistics.byteLength,scheduledParticles:h,integrationWorkgroups:g,isContinuation:!e,targetTime:y,complete:b,time:this.time,active:f[0],expired:f[1],outsideDomain:f[2],missingData:f[3],toleranceFailure:f[4],numericalFailure:f[5],pending:f[6],acceptedSteps:p,rejectedSteps:m,...v===void 0?{}:{gpuMilliseconds:v}}}catch(e){throw this.unavailable=!0,e}finally{this.busy=!1}}},Aa=`
struct Settings {viewport: vec4f, orbit: vec4f, history: vec4u, style: vec4f};
@group(0) @binding(0) var<uniform> settings: Settings;
@group(0) @binding(1) var<storage, read> frames: array<vec4f>;
const CORNERS = array<vec2f, 6>(vec2f(0,-1),vec2f(1,-1),vec2f(0,1),vec2f(0,1),vec2f(1,-1),vec2f(1,1));
struct Vertex {
  @builtin(position) position: vec4f,
  @location(0) depth: f32,
  @location(1) edge: f32,
  @location(2) opacity: f32,
  @location(3) color: vec3f
};
fn camera(position: vec3f) -> vec3f {
  let longitude = settings.orbit.x;
  let pitch = settings.orbit.y;
  let horizontal = position.y * cos(longitude) - position.x * sin(longitude);
  let forward = position.x * cos(longitude) + position.y * sin(longitude);
  return vec3f(horizontal, position.z * cos(pitch) - forward * sin(pitch),
    position.z * sin(pitch) + forward * cos(pitch));
}
@vertex fn vertexMain(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Vertex {
  let selected = instance % settings.history.w;
  var seed = selected * 747796405u + 2891336453u;
  seed = ((seed >> ((seed >> 28u) + 4u)) ^ seed) * 277803737u;
  seed = (seed >> 22u) ^ seed;
  let stride = u32(settings.style.w);
  let particle = min(selected * stride + seed % stride, settings.history.x - 1u);
  let segment = instance / settings.history.w;
  let firstSlot = (settings.history.y + segment) % settings.history.z;
  let secondSlot = (firstSlot + 1u) % settings.history.z;
  let first = frames[firstSlot * settings.history.x + particle];
  let second = frames[secondSlot * settings.history.x + particle];
  let corner = CORNERS[vertex % 6u];
  let lower = f32(vertex / 6u) / 4.0;
  let upper = lower + 0.25;
  // Normalized linear interpolation stays on the short great circle; subdivision
  // avoids a straight screen-space chord and does not introduce a longitude seam.
  let start = camera(normalize(mix(first.xyz, second.xyz, lower)));
  let end = camera(normalize(mix(first.xyz, second.xyz, upper)));
  let center = mix(start, end, corner.x);
  let direction = end.xy - start.xy;
  let normal = vec2f(-direction.y, direction.x) / max(length(direction), 1e-8);
  let scale = min(settings.viewport.x, settings.viewport.y) * 0.82;
  var output: Vertex;
  output.position = vec4f(center.xy * scale / settings.viewport.xy + normal * corner.y * settings.viewport.z / settings.viewport.xy, 0, 1);
  output.depth = center.z;
  output.edge = corner.y;
  let age = settings.orbit.z - mix(first.w, second.w, mix(lower, upper, corner.x));
  output.opacity = exp(-3.0 * age / max(settings.orbit.w, 1e-6)) * settings.viewport.w;
  // Undefined antipodal arcs and stationary samples must not produce ribbons.
  if (dot(first.xyz, second.xyz) < 0.0 || length(direction) < 1e-8) {output.opacity = 0.0;}
  let speed = length(second.xyz - first.xyz) / max(second.w - first.w, 1e-6);
  let cold = mix(vec3f(0.05,0.16,0.42),vec3f(0.07,0.8,0.85),smoothstep(0.0,0.15,speed));
  output.color = mix(cold,vec3f(1.0,0.68,0.3),smoothstep(0.15,0.3,speed));
  return output;
}
@fragment fn fragmentMain(input: Vertex) -> @location(0) vec4f {
  if (input.depth < 0.0) {discard;}
  return vec4f(input.color, clamp(input.opacity * (1.0 - abs(input.edge)), 0.0, 0.85));
}`,ja=class{device;particleCount;history;model;settings;stride;renderedCount;constructor(e,t){this.device=e,this.particleCount=t,N(Number.isSafeInteger(t)&&t>0),this.stride=Math.ceil(t/8192),this.renderedCount=Math.ceil(t/this.stride),this.history=new p(e,{particleCount:t,capacity:Math.min(24,Math.floor(e.limits.maxStorageBufferBindingSize/(t*16)))}),this.settings=e.createBuffer({byteLength:64,usage:O.UNIFORM|O.COPY_DST}),this.model=new va(e,{id:`spherical-geodesic-trails`,source:Aa,vertexCount:24,shaderLayout:{attributes:[],bindings:[{name:`settings`,type:`uniform`,group:0,location:0},{name:`frames`,type:`read-only-storage`,group:0,location:1,visibility:1}]},bindings:{settings:this.settings,frames:this.history.buffer},parameters:{blend:!0,blendColorSrcFactor:`src-alpha`,blendColorDstFactor:`one-minus-src-alpha`,depthWriteEnabled:!1}})}capture(e,t,n){let r=this.history.frames.at(-1);if(r&&t-r.time<n/(this.history.capacity-1))return;let i=this.device.createCommandEncoder();this.history.record(i,e,t),this.device.submit(i.finish())}draw(e,t){let n=this.history.frames;if(n.length<2)return;let r=new Float32Array(16);r.set([t.width,t.height,t.widthPixels,t.exposure,t.longitude,t.latitude,t.time,t.duration]),new Uint32Array(r.buffer).set([this.particleCount,n[0].byteOffset/this.history.frameByteLength,this.history.capacity,this.renderedCount],8),r[15]=this.stride,this.settings.write(r),this.model.setInstanceCount(this.renderedCount*(n.length-1)),this.model.draw(e)}destroy(){this.model.destroy(),this.settings.destroy(),this.history.destroy()}};function Ma(e,t=0){let n=new Float32Array(256*256),r=new Float32Array(256*256);for(let i=0;i<256;i++)for(let a=0;a<256;a++){let o=a/255,s=i/255,c=i*256+a;if(e===`weather`){let e=o*Math.PI*2,i=(s-.5)*Math.PI,a=e*3-t*.12,l=i+.12*Math.sin(a),u=Math.cos(i)**2;n[c]=u*(.035+.055*Math.sin(l*5)),r[c]=u*.012*Math.cos(a)*Math.cos(i*2);let d=Math.min(1,Math.max(0,(Math.abs(i)-.7)/.65)),f=d*d*(3-2*d),p=i>=0?1:-1,m=e*3-p*t*.18;n[c]+=p*f*(.06+.018*Math.cos(m)),r[c]+=f*Math.cos(i)*.012*Math.sin(m);for(let[e,i,a]of[[.22,.68,1],[.57,.3,-1],[.78,.72,1],[.4,.4,-1]]){let l=(o-(e+.025*Math.sin(t*.09+e*8))+1.5)%1-.5,d=s-i-.025*Math.sin(t*.11),f=a*1.7*Math.exp(-(l**2+d**2)/.006);n[c]-=d*f*u,r[c]+=l*f*u}}else if(e===`jet`){let e=(s-(.5+.16*Math.sin(o*Math.PI*4)))*10;n[c]=.14/Math.cosh(e)**2,r[c]=n[c]*.64*Math.PI*Math.cos(o*Math.PI*4)}else if(e===`vortex`)for(let e of[.32,.68]){let t=o-e,i=s-.5,a=(e<.5?1:-1)*.012/(t**2+i**2+.015);n[c]-=i*a,r[c]+=t*a}else{let e=.25*Math.sin(2*Math.PI*t/10),i=2*o,a=e*i**2+(1-2*e)*i,l=2*e*i+1-2*e;n[c]=-.13*Math.sin(Math.PI*a)*Math.cos(Math.PI*s),r[c]=.26*Math.cos(Math.PI*a)*Math.sin(Math.PI*s)*l}}return{dimensions:[`y`,`x`],shape:[256,256],eastward:n,northward:r,valid:new Uint8Array(256*256).fill(1)}}function Na(){let e=new Float32Array(1056),t=new Float32Array(1056);function n(e,t){return e===0||t===0||e===32||t===32?0:Math.sin(e*Math.PI/32)*Math.sin(t*Math.PI/32)*.06}for(let r=0;r<=32;r++)for(let i=0;i<=32;i++)r<32&&(e[r*33+i]=-32*(n(i,r+1)-n(i,r))),i<32&&(t[r*32+i]=32*(n(i+1,r)-n(i,r)));return{layout:`c-grid`,shape:[32,32],eastward:e,northward:t,eastwardValid:new Uint8Array(e.length).fill(1),northwardValid:new Uint8Array(t.length).fill(1)}}function Pa(e){let t=new Float32Array(8385*3),n=[.12*Math.sin(e*.08),.22,.08*Math.cos(e*.08)];for(let e=0;e<65;e++){let r=-Math.PI/2+e/64*Math.PI;for(let i=0;i<129;i++){let a=-Math.PI+i/128*2*Math.PI,o=Math.cos(r)*Math.cos(a),s=Math.cos(r)*Math.sin(a),c=Math.sin(r);t.set([n[1]*c-n[2]*s,n[2]*o-n[0]*c,n[0]*s-n[1]*o],(e*129+i)*3)}}return{shape:[65,129],velocity:t}}function Fa(e){let t=new Float32Array(e*3);for(let n=0;n<e;n++){let r=1-2*(n+.5)/e,i=n*Math.PI*(3-Math.sqrt(5)),a=Math.sqrt(1-r*r);t.set([a*Math.cos(i),a*Math.sin(i),r],n*3)}return t}var Ia=`// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors
import {luma, Buffer, Texture, type Framebuffer} from '@luma.gl/core/api';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import {Model, loadImageBitmap} from '@luma.gl/engine/api';
import {GPUGraphFrame} from '@luma.gl/graph/api';
import {GLOBE_PRESENTATION} from './globe';
import {SphericalTrails} from './spherical-trails';
import {
  SphericalFlowGraph,
  SphericalFlowTracer,
  ScientificFlowGraph,
  ScientificFlowTracer,
  type FlowGraphStep,
  type ScientificFlowTraceResult
} from '@luma.gl/graph/gpu-simulation';
import {makeField} from './fields';
import {makeStaggeredGyre} from './staggered-field';
import {makeSphericalField, makeSphericalPositions} from './spherical-field';
import {ObservatoryControlPanel} from './control-panel';
import './style.css';

function element<ElementType extends HTMLElement>(identifier: string): ElementType {
  return document.querySelector<ElementType>('#' + identifier)!;
}
const canvas = element<HTMLCanvasElement>('flow');
const status = element<HTMLElement>('status');
const source = /* wgsl */ \`
struct View {size: vec4f, options: vec4f};
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read> current: array<vec4f>;
@group(0) @binding(2) var<storage, read> previous: array<vec4f>;
@group(0) @binding(3) var<storage, read> diagnostics: array<vec4f>;
const CORNERS = array<vec2f, 6>(vec2f(0,-1),vec2f(1,-1),vec2f(0,1),vec2f(0,1),vec2f(1,-1),vec2f(1,1));
struct Vertex {@builtin(position) position: vec4f, @location(0) color: vec3f, @location(1) edge: vec2f};
@vertex fn vertexMain(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Vertex {
  let particleCount = arrayLength(&current);
  let index = instance % particleCount;
  var wrapOffset = 0.0;
  if (instance >= particleCount) {wrapOffset = select(-1.0, 1.0, previous[index].x < 0.5);}
  var particle = current[index];
  var before = previous[index];
  if (instance >= particleCount) {wrapOffset = select(-1.0, 1.0, before.x < 0.5);}
  var displacement = particle.xy - before.xy;
  if (view.options.z > 0.5) {displacement.x -= round(displacement.x);}
  let velocity = length(displacement) / max(particle.z - before.z, 0.00001) * select(1.0, 3.0, view.options.z > 0.5);
  let corner = CORNERS[vertex];
  let aspect = view.size.x / view.size.y;
  let extent = select(1.8 * vec2f(min(1.0, 1.0 / aspect), min(1.0, aspect)), vec2f(2.0), view.options.z > 0.5);
  let direction = displacement * extent * view.size.xy;
  let normal = vec2f(-direction.y, direction.x) / max(length(direction), 0.001);
  var output: Vertex;
  let center = before.xy + displacement * corner.x + vec2f(wrapOffset, 0);
  output.position = vec4f((center - 0.5) * extent + normal * corner.y * view.size.z / view.size.xy, 0, 1);
  if (particle.z < 0.0 || particle.w != before.w) {output.position = vec4f(3,3,0,1);}
  let cold = mix(vec3f(0.05,0.16,0.42),vec3f(0.07,0.8,0.85),smoothstep(0.0,0.15,velocity));
  output.color = mix(cold,vec3f(1.0,0.68,0.3),smoothstep(0.15,0.3,velocity));
  if (view.options.y > 0.5) {
    let particleDiagnostics = diagnostics[index];
    if (view.options.x > 0.5 && view.options.x < 1.5) {
      let stepScale = clamp(log2(max(particleDiagnostics.w, 0.0001) / 0.0001) / log2(10000.0), 0.0, 1.0);
      output.color = mix(vec3f(0.7,0.12,0.7), vec3f(0.2,1.0,0.65), stepScale);
    }
    if (particleDiagnostics.z > 0.5) {
      output.position = vec4f((particle.xy + vec2f(wrapOffset, 0) - 0.5) * extent + vec2f((corner.x - 0.5) * 2.0, corner.y) * 3.0 / view.size.xy, 0, 1);
      output.color = vec3f(1.0,0.45,0.12);
      if (particleDiagnostics.z == 1.0) {output.color = vec3f(0.5);}
      if (particleDiagnostics.z == 3.0) {output.color = vec3f(0.85,0.2,0.85);}
      if (particleDiagnostics.z >= 4.0) {output.color = vec3f(1.0,0.1,0.15);}
    } else if (view.options.x > 1.5) {output.color = vec3f(0.2,1.0,0.65);}
  }
  output.color *= view.size.w * (0.25 + 0.75 * min(particle.z, 1.0));
  output.edge = corner;
  return output;
}
@fragment fn fragmentMain(input: Vertex) -> @location(0) vec4f {
  let opacity = (1.0 - abs(input.edge.y)) * (0.35 + 0.65 * input.edge.x);
  return vec4f(input.color * opacity, 1);
}\`;

try {
  const device = await luma.createDevice({
    adapters: [webgpuAdapter],
    optionalFeatures: ['timestamp-query'],
    createCanvasContext: {canvas, autoResize: true},
    onError: error => {
      throw error;
    }
  });
  const view = device.createBuffer({byteLength: 32, usage: Buffer.UNIFORM | Buffer.COPY_DST});
  let history: Framebuffer;
  let historyTexture: Texture;
  let historyWidth = 0;
  let historyHeight = 0;
  const fullscreen = \`
struct Vertex {@builtin(position) position: vec4f};
@vertex fn vertexMain(@builtin(vertex_index) index: u32) -> Vertex {
 let corners = array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));
 var output: Vertex; output.position = vec4f(corners[index],0,1); return output;
}
\`;
  const fade = new Model(device, {
    id: 'fade-trails',
    shaderLayout: {
      attributes: [],
      bindings: [{name: 'view', type: 'uniform', group: 0, location: 0}]
    },
    bindings: {view},
    source:
      fullscreen +
      \`
struct View {size: vec4f, options: vec4f};
@group(0) @binding(0) var<uniform> view: View;
@fragment fn fragmentMain() -> @location(0) vec4f {return vec4f(0.018,0.035,0.055,view.options.w);}\`,
    vertexCount: 3,
    parameters: {
      blend: true,
      blendColorSrcFactor: 'src-alpha',
      blendColorDstFactor: 'one-minus-src-alpha',
      depthWriteEnabled: false
    }
  });
  const earthImage = await loadImageBitmap('earth.jpg');
  const earthTexture = device.createTexture({
    id: 'weather-earth',
    width: earthImage.width,
    height: earthImage.height,
    data: earthImage,
    format: 'rgba8unorm',
    usage: Texture.SAMPLE | Texture.COPY_DST | Texture.RENDER,
    sampler: {
      minFilter: 'linear',
      magFilter: 'linear',
      addressModeU: 'repeat',
      addressModeV: 'clamp-to-edge'
    }
  });
  earthImage.close();
  const presentation = device.createBuffer({
    byteLength: 32,
    usage: Buffer.UNIFORM | Buffer.COPY_DST
  });
  const present = new Model(device, {
    id: 'present-trails',
    source: fullscreen + GLOBE_PRESENTATION,
    vertexCount: 3,
    shaderLayout: {
      attributes: [],
      bindings: [
        {name: 'history', type: 'texture', group: 0, location: 0},
        {name: 'earth', type: 'texture', group: 0, location: 1},
        {name: 'presentation', type: 'uniform', group: 0, location: 3}
      ]
    },
    bindings: {earth: earthTexture, presentation}
  });
  let globeLongitude = -0.4;
  let globeLatitude = 0;
  let dragPosition: {horizontal: number; vertical: number} | undefined;
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', event => {
    if (controls.settings.field !== 'weather' && controls.settings.field !== 'spherical') return;
    dragPosition = {horizontal: event.clientX, vertical: event.clientY};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (dragPosition === undefined) return;
    globeLongitude -= (event.clientX - dragPosition.horizontal) * 0.006;
    globeLatitude = Math.max(
      -Math.PI / 2,
      Math.min(Math.PI / 2, globeLatitude + (event.clientY - dragPosition.vertical) * 0.006)
    );
    dragPosition = {horizontal: event.clientX, vertical: event.clientY};
  });
  const finishDrag = () => {
    dragPosition = undefined;
  };
  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', finishDrag);
  canvas.addEventListener('lostpointercapture', finishDrag);
  function resizeHistory() {
    if (history && historyWidth === canvas.width && historyHeight === canvas.height) return;
    history?.destroy();
    historyTexture?.destroy();
    historyWidth = canvas.width;
    historyHeight = canvas.height;
    historyTexture = device.createTexture({
      width: historyWidth,
      height: historyHeight,
      format: 'rgba16float',
      usage: Texture.RENDER | Texture.SAMPLE
    });
    history = device.createFramebuffer({colorAttachments: [historyTexture]});
    const clear = device.beginRenderPass({
      framebuffer: history,
      clearColor: [0.018, 0.035, 0.055, 1]
    });
    clear.end();
    device.submit();
    present.setBindings({history: historyTexture});
  }
  let graph: ScientificFlowGraph | ScientificFlowTracer | SphericalFlowGraph | SphericalFlowTracer;
  let activeField = 'gyre';
  let activeIntegrator = 'rk4';
  let activeCount = 262144;
  let restartRequested = false;
  let queuedTime = 0;
  let graphSamples = 0;
  let traceResult: ScientificFlowTraceResult | undefined;
  let particles: Model;
  /** GPU history for the spherical preset, independent of the screen atlas. */
  let sphericalTrails: SphericalTrails | undefined;
  const controls = new ObservatoryControlPanel(
    element<HTMLElement>('observatory-panels'),
    restart => {
      restartRequested ||= restart;
      updateLegend();
    },
    () => {
      restartRequested = true;
    }
  );
  function updateLegend() {
    const mode =
      activeField !== 'spherical' && activeIntegrator === 'rk45'
        ? controls.settings.coloring
        : 'speed';
    element<HTMLElement>('legend-low').textContent =
      mode === 'step' ? 'SHORT STEP' : mode === 'status' ? 'ACTIVE' : 'LOW VELOCITY';
    element<HTMLElement>('legend-high').textContent =
      mode === 'step' ? 'LONG STEP' : mode === 'status' ? 'STOPPED' : 'HIGH';
    element<HTMLElement>('legend-ramp').style.background =
      mode === 'step'
        ? 'linear-gradient(90deg,#b31fb3,#33ffa6)'
        : mode === 'status'
          ? 'linear-gradient(90deg,#33ffa6,#888,#ff731f,#d933d9,#ff1a26)'
          : 'linear-gradient(90deg,#164d9b,#24d8db,#c7e9a0,#ffb365)';
  }
  let snapshotEnd = 0.25;
  let previousFrame = performance.now();
  function restart() {
    controls.resetGraphDiagnostics();
    graphSamples = 0;
    particles?.destroy();
    sphericalTrails?.destroy();
    sphericalTrails = undefined;
    graph?.destroy();
    snapshotEnd = 0.25;
    previousFrame = performance.now();
    activeField = controls.settings.field;
    activeIntegrator = controls.settings.integrator;
    activeCount = controls.settings.particleCount;
    queuedTime = 0;
    traceResult = undefined;
    const fields = {
      input: activeField === 'c-grid' ? makeStaggeredGyre() : makeField(activeField, 0),
      ...(activeField === 'gyre' || activeField === 'weather'
        ? {nextInput: makeField(activeField, snapshotEnd), timeRange: [0, snapshotEnd] as const}
        : {}),
      bounds: [0, 0, 1, 1] as const,
      periodicLongitude: activeField === 'weather',
      lifetime: 45
    };
    if (activeField === 'spherical') {
      /** Both spherical solvers share stable Cartesian state and geodesic trail storage. */
      const sphericalProps = {
        input: makeSphericalField(0),
        nextInput: makeSphericalField(snapshotEnd),
        timeRange: [0, snapshotEnd] as const,
        positions: makeSphericalPositions(activeCount),
        maximumTimeStep: 1 / 30,
        radius: 1
      };
      graph =
        activeIntegrator === 'rk45'
          ? new SphericalFlowTracer(device, {
              ...sphericalProps,
              tolerance: controls.settings.tolerance,
              maximumAttempts: 16,
              scheduling: controls.settings.scheduling === 'persistent' ? 'persistent' : 'dense',
              dispatchesPerReadback: controls.settings.dispatchesPerReadback
            })
          : new SphericalFlowGraph(device, {
              ...sphericalProps,
              integrator: activeIntegrator === 'rk2' ? 'rk2' : 'rk4'
            });
      sphericalTrails = new SphericalTrails(device, activeCount);
      sphericalTrails.capture(graph.output, graph.time, controls.settings.trailPersistence);
    } else if (activeIntegrator === 'rk45') {
      const positions = new Float32Array(activeCount * 2);
      const side = Math.ceil(Math.sqrt(activeCount));
      for (let index = 0; index < activeCount; index++) {
        positions[index * 2] = ((index % side) + 0.5) / side;
        positions[index * 2 + 1] = (Math.floor(index / side) + 0.5) / side;
      }
      graph = new ScientificFlowTracer(device, {
        ...fields,
        positions,
        tolerance: controls.settings.tolerance,
        maximumAttempts: 16,
        scheduling: controls.settings.scheduling,
        dispatchesPerReadback: controls.settings.dispatchesPerReadback
      });
    } else {
      graph = new ScientificFlowGraph(device, {
        ...fields,
        particleCount: activeCount,
        seed: 17,
        integrator: activeIntegrator === 'rk2' ? 'rk2' : 'rk4'
      });
      graph.step(0);
    }
    controls.updateTelemetry({
      time: graph.time,
      queuedTime,
      particleCount: activeCount,
      integrator: activeIntegrator,
      framesPerSecond: 0,
      traceResult
    });
    updateLegend();
    particles = new Model(device, {
      id: 'scientific-flow-streaks',
      source,
      vertexCount: 6,
      instanceCount: controls.settings.particleCount * (activeField === 'weather' ? 2 : 1),
      shaderLayout: {
        attributes: [],
        bindings: [
          {name: 'view', type: 'uniform', group: 0, location: 0},
          {name: 'current', type: 'read-only-storage', group: 0, location: 1, visibility: 1},
          {name: 'previous', type: 'read-only-storage', group: 0, location: 2, visibility: 1},
          {name: 'diagnostics', type: 'read-only-storage', group: 0, location: 3, visibility: 1}
        ]
      },
      parameters: {
        blend: true,
        blendColorOperation: 'add',
        blendColorSrcFactor: 'one',
        blendColorDstFactor: 'one',
        depthWriteEnabled: false
      }
    });
    historyWidth = 0;
    resizeHistory();
  }
  // Opt-in fixed-work measurement through the normal globe frame loop.
  const requestedBenchmark = new URLSearchParams(location.search).get('benchmarkScheduling');
  const benchmarkMode =
    requestedBenchmark === 'dense' || requestedBenchmark === 'persistent'
      ? requestedBenchmark
      : undefined;
  const benchmarkFrames: number[] = [];
  let benchmarkFrame = 0;
  let benchmarkPreviousFrame = 0;
  if (benchmarkMode === 'dense' || benchmarkMode === 'persistent') {
    Object.assign(controls.settings, {
      field: 'spherical',
      integrator: 'rk45',
      scheduling: benchmarkMode,
      dispatchesPerReadback: 16,
      particleCount: 65536,
      paused: false,
      timeScale: 1
    });
  }
  restart();
  let frames = 0;
  let lastReport = performance.now();
  let animationFrame = 0;
  let stopped = false;
  let currentFrame: Promise<void> | undefined;
  async function animate(now: number) {
    if (stopped) return;
    try {
      if (restartRequested) {
        restart();
        restartRequested = false;
      }
      // Discard long background-tab gaps; normal playback follows elapsed wall time.
      const frameSeconds = Math.min(0.1, Math.max(0, (now - previousFrame) / 1000));
      let deltaTime = benchmarkMode ? 1 / 30 : frameSeconds * controls.settings.timeScale;
      previousFrame = now;
      resizeHistory();
      controls.redraw();
      if (!controls.settings.paused) {
        queuedTime += deltaTime;
        let firstSegment = true;
        while (
          queuedTime > 0 ||
          ((graph instanceof ScientificFlowTracer || graph instanceof SphericalFlowTracer) &&
            graph.hasPendingWork)
        ) {
          if (
            (activeField === 'gyre' || activeField === 'weather' || activeField === 'spherical') &&
            graph.remainingTime === 0 &&
            !(
              (graph instanceof ScientificFlowTracer || graph instanceof SphericalFlowTracer) &&
              graph.hasPendingWork
            )
          ) {
            snapshotEnd += 0.25;
            if (graph instanceof SphericalFlowGraph || graph instanceof SphericalFlowTracer)
              graph.setNextSnapshot(makeSphericalField(snapshotEnd), snapshotEnd);
            else graph.setNextSnapshot(makeField(activeField, snapshotEnd), snapshotEnd);
          }
          deltaTime =
            activeField === 'gyre' || activeField === 'weather' || activeField === 'spherical'
              ? Math.min(queuedTime, graph.remainingTime)
              : queuedTime;
          const fixedGraph =
            graph instanceof ScientificFlowGraph || graph instanceof SphericalFlowGraph
              ? graph
              : undefined;
          const querySet =
            fixedGraph && graphSamples++ % 60 === 0 && device.features.has('timestamp-query')
              ? device.createQuerySet({type: 'timestamp', count: 2})
              : undefined;
          let step: FlowGraphStep | undefined;
          try {
            using frame = fixedGraph
              ? new GPUGraphFrame(device.createCommandEncoder({timeProfilingQuerySet: querySet}))
              : undefined;
            if (graph instanceof ScientificFlowTracer || graph instanceof SphericalFlowTracer) {
              if (graph.hasPendingWork) traceResult = await graph.continue();
              else {
                queuedTime -= deltaTime;
                traceResult = await graph.advance(deltaTime);
              }
              /** Every dispatch in the batch contributes a separate inspectable trace. */
              for (const encoding of traceResult.encodings)
                controls.diagnostics.record(graph.commandGraph, encoding);
            } else if (fixedGraph && frame) {
              const substeps = Math.max(1, Math.ceil(deltaTime / fixedGraph.maximumTimeStep));
              step = fixedGraph.record(frame, deltaTime / substeps, substeps);
            }
            if (stopped) return;
            view.write(
              new Float32Array([
                canvas.width,
                canvas.height,
                controls.settings.streakWidth,
                // Dense closed-cell circulation needs less additive exposure than the weather atlas.
                (controls.settings.exposure * 1.2 * 65536 * (activeField === 'c-grid' ? 0.08 : 1)) /
                  activeCount,
                controls.settings.coloring === 'step'
                  ? 1
                  : controls.settings.coloring === 'status'
                    ? 2
                    : 0,
                activeIntegrator === 'rk45' ? 1 : 0,
                activeField === 'spherical' ? 2 : activeField === 'weather' ? 1 : 0,
                1 - Math.exp(-frameSeconds / controls.settings.trailPersistence)
              ])
            );
            const current = step?.output ?? graph.output;
            particles.setBindings({
              view,
              current,
              previous: step?.previous ?? graph.previous,
              diagnostics:
                graph instanceof ScientificFlowTracer || graph instanceof SphericalFlowTracer
                  ? graph.diagnostics
                  : current
            });
            const encoder = frame?.commandEncoder ?? device.commandEncoder;
            const pass = encoder.beginRenderPass({framebuffer: history, clearColor: false});
            if (firstSegment) fade.draw(pass);
            if (!sphericalTrails) particles.draw(pass);
            pass.end();
            if (frame && fixedGraph && step) {
              frame.submit();
              frame.complete();
              queuedTime -= deltaTime;
              controls.diagnostics.record(fixedGraph.commandGraph, step.encoding, querySet);
            } else {
              device.submit();
            }
          } catch (error) {
            querySet?.destroy();
            throw error;
          }
          firstSegment = false;
          if (graph instanceof ScientificFlowTracer || graph instanceof SphericalFlowTracer) break; // One bounded batch per animation frame.
        }
      }
      if (
        (activeField === 'weather' || activeField === 'spherical') &&
        controls.settings.rotateGlobe &&
        !controls.settings.paused &&
        dragPosition === undefined
      ) {
        globeLongitude += frameSeconds * 0.06;
      }
      presentation.write(
        new Float32Array([
          canvas.width,
          canvas.height,
          globeLongitude,
          activeField === 'spherical' ? 2 : activeField === 'weather' ? 1 : 0,
          globeLatitude,
          0,
          0,
          0
        ])
      );
      const sphericalDuration =
        controls.settings.trailPersistence * Math.max(controls.settings.timeScale, 0.01);
      sphericalTrails?.capture(graph.output, graph.time, sphericalDuration);
      const screen = device.beginRenderPass({clearColor: [0.018, 0.035, 0.055, 1]});
      present.draw(screen);
      if (sphericalTrails) {
        sphericalTrails.draw(screen, {
          width: canvas.width,
          height: canvas.height,
          longitude: globeLongitude,
          latitude: globeLatitude,
          time: graph.time,
          duration: sphericalDuration,
          widthPixels: controls.settings.streakWidth,
          exposure: controls.settings.exposure
        });
      }
      screen.end();
      device.submit();
      if (benchmarkMode) {
        benchmarkFrame++;
        if (benchmarkFrame > 60) benchmarkFrames.push(now - benchmarkPreviousFrame);
        benchmarkPreviousFrame = now;
        if (benchmarkFrames.length === 180) {
          const sorted = [...benchmarkFrames].sort((left, right) => left - right);
          const report = document.createElement('pre');
          report.id = 'globe-benchmark-result';
          report.textContent = JSON.stringify({
            scheduling: benchmarkMode,
            width: canvas.width,
            height: canvas.height,
            particleCount: activeCount,
            time: graph.time,
            queuedTime,
            meanMilliseconds: sorted.reduce((total, value) => total + value, 0) / sorted.length,
            medianMilliseconds: sorted[90],
            p95Milliseconds: sorted[170],
            frameMilliseconds: benchmarkFrames
          });
          document.body.append(report);
          return;
        }
      }
      frames++;
      if (now - lastReport > 500) {
        status.textContent = \`\${activeCount.toLocaleString()} particles · \${Math.round((frames * 1000) / (now - lastReport))} fps · \${activeIntegrator.toUpperCase()}\${activeField === 'weather' ? ' · synthetic winds · drag to rotate' : ''}\${controls.settings.paused ? ' · paused' : ''}\`;
        controls.updateTelemetry({
          time: graph.time,
          queuedTime,
          particleCount: activeCount,
          integrator: activeIntegrator,
          framesPerSecond: Math.round((frames * 1000) / (now - lastReport)),
          traceResult
        });
        frames = 0;
        lastReport = now;
      }
      animationFrame = requestAnimationFrame(now => {
        currentFrame = animate(now);
      });
    } catch (error) {
      fail(error);
    }
  }
  animationFrame = requestAnimationFrame(now => {
    currentFrame = animate(now);
  });
  window.addEventListener(
    'pagehide',
    () => {
      stopped = true;
      cancelAnimationFrame(animationFrame);
      // Await the sole in-flight counter readback before releasing GPU resources.
      void (currentFrame ?? Promise.resolve()).then(() => {
        controls.destroy();
        particles.destroy();
        sphericalTrails?.destroy();
        graph.destroy();
        view.destroy();
        fade.destroy();
        present.destroy();
        presentation.destroy();
        earthTexture.destroy();
        history.destroy();
        historyTexture.destroy();
        device.destroy();
      });
    },
    {once: true}
  );
} catch (error) {
  fail(error);
}

function fail(error: unknown) {
  const message = element<HTMLElement>('error');
  message.hidden = false;
  message.textContent = \`The observatory requires WebGPU. Open this example in a browser with WebGPU enabled. \${String(error)}\`;
  status.textContent = 'Simulation unavailable';
}
`,La=`// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors
import type {ScientificVectorFieldInput} from '@luma.gl/graph/gpu-simulation';

/** Reproducible analytic benchmarks, not observational ocean or weather data. */
export function makeField(name: string, time = 0): ScientificVectorFieldInput {
  const size = 256;
  const eastward = new Float32Array(size * size);
  const northward = new Float32Array(size * size);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const horizontal = column / (size - 1);
      const vertical = row / (size - 1);
      const index = row * size + column;
      if (name === 'weather') {
        // Illustrative normalized flow: evolving zonal winds and drifting storm systems.
        const longitude = horizontal * Math.PI * 2;
        const latitude = (vertical - 0.5) * Math.PI;
        const wave = longitude * 3 - time * 0.12;
        const jetLatitude = latitude + 0.12 * Math.sin(wave);
        const envelope = Math.cos(latitude) ** 2;
        eastward[index] = envelope * (0.035 + 0.055 * Math.sin(jetLatitude * 5));
        // Cross-equatorial meanders avoid an artificial latitude-zero transport barrier.
        northward[index] = envelope * 0.012 * Math.cos(wave) * Math.cos(latitude * 2);
        // Angular circulation stays finite at high latitudes: projected speed naturally
        // shrinks with the circumference, without leaving an artificial empty polar cap.
        const polarWeight = Math.min(1, Math.max(0, (Math.abs(latitude) - 0.7) / 0.65));
        const polarEnvelope = polarWeight * polarWeight * (3 - 2 * polarWeight);
        const hemisphere = latitude >= 0 ? 1 : -1;
        const polarWave = longitude * 3 - hemisphere * time * 0.18;
        eastward[index] += hemisphere * polarEnvelope * (0.06 + 0.018 * Math.cos(polarWave));
        northward[index] += polarEnvelope * Math.cos(latitude) * 0.012 * Math.sin(polarWave);
        for (const [centerLongitude, centerLatitude, spin] of [
          [0.22, 0.68, 1],
          [0.57, 0.3, -1],
          [0.78, 0.72, 1],
          [0.4, 0.4, -1]
        ]) {
          const center = centerLongitude + 0.025 * Math.sin(time * 0.09 + centerLongitude * 8);
          const horizontalDistance = ((horizontal - center + 1.5) % 1) - 0.5;
          const verticalDistance = vertical - centerLatitude - 0.025 * Math.sin(time * 0.11);
          const strength =
            spin * 1.7 * Math.exp(-(horizontalDistance ** 2 + verticalDistance ** 2) / 0.006);
          eastward[index] -= verticalDistance * strength * envelope;
          northward[index] += horizontalDistance * strength * envelope;
        }
      } else if (name === 'jet') {
        const center = 0.5 + 0.16 * Math.sin(horizontal * Math.PI * 4);
        const distance = (vertical - center) * 10;
        eastward[index] = 0.14 / Math.cosh(distance) ** 2;
        northward[index] = eastward[index] * 0.64 * Math.PI * Math.cos(horizontal * Math.PI * 4);
      } else if (name === 'vortex') {
        for (const center of [0.32, 0.68]) {
          const horizontalDistance = horizontal - center;
          const verticalDistance = vertical - 0.5;
          const strength =
            ((center < 0.5 ? 1 : -1) * 0.012) /
            (horizontalDistance ** 2 + verticalDistance ** 2 + 0.015);
          eastward[index] -= verticalDistance * strength;
          northward[index] += horizontalDistance * strength;
        }
      } else {
        const oscillation = 0.25 * Math.sin((2 * Math.PI * time) / 10);
        const coordinate = 2 * horizontal;
        const warped = oscillation * coordinate ** 2 + (1 - 2 * oscillation) * coordinate;
        const derivative = 2 * oscillation * coordinate + 1 - 2 * oscillation;
        eastward[index] = -0.13 * Math.sin(Math.PI * warped) * Math.cos(Math.PI * vertical);
        northward[index] =
          0.26 * Math.cos(Math.PI * warped) * Math.sin(Math.PI * vertical) * derivative;
      }
    }
  }
  return {
    dimensions: ['y', 'x'],
    shape: [size, size],
    eastward,
    northward,
    valid: new Uint8Array(size * size).fill(1)
  };
}
`,Ra=`// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Project the advected trail atlas onto a lit globe without smearing trails as the camera turns. */
export const GLOBE_PRESENTATION = /* wgsl */ \`
@group(0) @binding(0) var history: texture_2d<f32>;
@group(0) @binding(1) var earth: texture_2d<f32>;
struct Presentation {viewport: vec4f, orbit: vec4f};
@group(0) @binding(3) var<uniform> presentation: Presentation;
const PI: f32 = 3.14159265359;
@fragment fn fragmentMain(input: Vertex) -> @location(0) vec4f {
  if (presentation.viewport.w < 0.5) {return textureLoad(history, vec2i(input.position.xy), 0);}
  let screen = (input.position.xy - presentation.viewport.xy * 0.5) / (min(presentation.viewport.x, presentation.viewport.y) * 0.41);
  let radius = length(screen);
  let background = vec3f(0.006, 0.013, 0.028);
  if (radius > 1.0) {
    let halo = exp(-max(radius - 1.0, 0.0) * 28.0) * 0.3;
    return vec4f(background + vec3f(0.08, 0.4, 0.8) * halo, 1);
  }
  let normal = vec3f(screen.x, -screen.y, sqrt(max(0.0, 1.0 - radius * radius)));
  let pitch = presentation.orbit.x;
  let surfaceNormal = vec3f(normal.x, cos(pitch) * normal.y + sin(pitch) * normal.z,
    -sin(pitch) * normal.y + cos(pitch) * normal.z);
  let longitude = atan2(surfaceNormal.x, surfaceNormal.z) + presentation.viewport.z;
  let latitude = asin(clamp(surfaceNormal.y, -1.0, 1.0));
  let coordinates = vec2f(fract(longitude / (2.0 * PI) + 0.5), 0.5 - latitude / PI);
  let surface = textureLoad(earth, clamp(vec2i(coordinates * vec2f(textureDimensions(earth))), vec2i(0), vec2i(textureDimensions(earth)) - 1), 0).rgb;
  let light = 0.2 + 0.8 * max(dot(normal, normalize(vec3f(-0.5, 0.4, 1.0))), 0.0);
  let ocean = vec3f(0.018, 0.055, 0.09);
  let land = surface * vec3f(0.25, 0.4, 0.45);
  let base = (ocean + land) * light;
  let dimensions = vec2i(textureDimensions(history));
  let grid = coordinates * vec2f(dimensions) - 0.5;
  let lower = vec2i(floor(grid));
  let fraction = fract(grid);
  let left = (lower.x + dimensions.x) % dimensions.x;
  let right = (left + 1) % dimensions.x;
  let top = clamp(lower.y, 0, dimensions.y - 1);
  let bottom = clamp(lower.y + 1, 0, dimensions.y - 1);
  let trailColor = mix(
    mix(textureLoad(history, vec2i(left, top), 0).rgb, textureLoad(history, vec2i(right, top), 0).rgb, fraction.x),
    mix(textureLoad(history, vec2i(left, bottom), 0).rgb, textureLoad(history, vec2i(right, bottom), 0).rgb, fraction.x), fraction.y);
  let trails = max(trailColor - vec3f(0.018, 0.035, 0.055), vec3f(0));
  let rim = pow(1.0 - normal.z, 4.0);
  // Compress dense HDR trails without clipping their hue or washing out the Earth.
  let peak = max(trails.r, max(trails.g, trails.b));
  // Suppress the diffuse low-energy veil while retaining a bounded, bright core.
  // Fewer, wider streaks remain distinct instead of blending into an opaque atlas.
  let contrast = smoothstep(0.015, 0.16, peak);
  let intensity = 0.52 * (1.0 - exp(-peak * 3.0)) * contrast;
  let windGlow = trails / max(peak, 0.00001) * intensity;
  let color = base + windGlow * (0.45 + 0.55 * light) + rim * vec3f(0.06, 0.28, 0.5);
  return vec4f(color, 1);
}\`;
`,za=class{diagnostics=new y({traceTitle:`Trace`});graphNotices=new Set;settings={field:`weather`,rotateGlobe:!0,particleCount:65536,integrator:`rk4`,tolerance:1e-5,scheduling:`dense`,dispatchesPerReadback:1,coloring:`speed`,timeScale:1,exposure:.85,streakWidth:1.7,trailPersistence:.7,paused:!1};manager;settingsPanel;settingsHost=null;telemetryHost=null;telemetry;constructor(e,t,n){this.settingsPanel=new _({id:`observatory-settings`,schema:this.makeSchema(),settings:this.settings,onSettingsChange:e=>{if(e.field===`gfs`){window.location.href=`./gfs.html`;return}let n={...this.settings};(e.field===`gyre`||e.field===`vortex`||e.field===`jet`||e.field===`weather`||e.field===`spherical`||e.field===`c-grid`)&&(this.settings.field=e.field),(e.integrator===`rk2`||e.integrator===`rk4`||e.integrator===`rk45`)&&(this.settings.integrator=e.integrator),(e.scheduling===`dense`||e.scheduling===`active`||e.scheduling===`persistent`)&&(this.settings.scheduling=e.scheduling),(e.coloring===`speed`||e.coloring===`step`||e.coloring===`status`)&&(this.settings.coloring=e.coloring);for(let t of[`particleCount`,`tolerance`,`dispatchesPerReadback`,`timeScale`,`exposure`,`streakWidth`,`trailPersistence`])typeof e[t]==`number`&&(this.settings[t]=e[t]);typeof e.rotateGlobe==`boolean`&&(this.settings.rotateGlobe=e.rotateGlobe),typeof e.paused==`boolean`&&(this.settings.paused=e.paused),this.settingsPanel.setSchemaAndSettings(this.makeSchema(),this.settings),this.settingsHost&&v(this.settingsHost,this.settingsPanel.makePanel()),t(n.field!==this.settings.field||n.particleCount!==this.settings.particleCount||n.integrator!==this.settings.integrator||n.tolerance!==this.settings.tolerance||n.scheduling!==this.settings.scheduling||n.dispatchesPerReadback!==this.settings.dispatchesPerReadback)}}),this.manager=new s({parentElement:e}),this.manager.setProps({components:[new m({title:`Vector Observatory`,subtitle:`Scientific GPU advection`,directory:`experimental`,id:`vector-observatory`,websiteBaseUrl:`/`,appearance:`cinematic`,panel:a({id:`observatory-tabs`,theme:`dark`,panels:[h({id:`observatory-controls`,title:`Settings`,html:`<div data-observatory-settings></div><p><button type="button" data-observatory-reset>Reseed particles</button></p>`,onRender:e=>{f(e,`cinematic`),this.settingsHost=e.querySelector(`[data-observatory-settings]`),v(this.settingsHost,this.settingsPanel.makePanel());let t=e.querySelector(`[data-observatory-reset]`);return t.addEventListener(`click`,n),()=>{t.removeEventListener(`click`,n),this.settingsHost&&v(this.settingsHost,null),this.settingsHost=null}}}),h({id:`observatory-info`,title:`Info`,html:`<p>The weather globe shows synthetic jet streams, wind bands, drifting storms and polar vortices over Earth imagery. Drag horizontally to rotate and vertically to tilt toward either pole; disable Rotate globe to hold a view. The field evolves in illustrative seconds, not physical weather time. This is a 2D normalized flow projected onto a sphere, not a forecast or a spherical atmospheric solver. Longitude wraps continuously across the antimeridian. Latitude remains bounded.</p><p>The pole-crossing globe uses Cartesian unit-sphere RK2/RK4 or adaptive RK45 transport, equal-area seeds and a smooth evolving rotation field. Particle identities persist through the poles. Its bounded Cartesian history renders great-circle trails continuously through poles and the antimeridian, and reprojects while paused.</p><p>Trace an evolving double gyre, a vortex pair, or a meandering jet. These are synthetic fields sampled on a 256 × 256 regular grid, not observations. The C-grid gyre instead samples normal velocities on 32 × 32 cell faces, with a discrete streamfunction preserving cell flux balance and zero flow across the exterior faces.</p>
              <p>The double gyre has a ten-second cycle with linearly interpolated snapshots every 0.25 seconds. Streaks connect GPU particle states; the clock reports simulated seconds.</p>
              <p>Cartesian RK2 and RK4 continuously respawn particles; the spherical solvers preserve their release. Adaptive RK45 follows one scientific release with stable identities and explicit stopping reasons. Reseed starts a new release; changing the field, particle count, integrator or tolerance also reseeds.</p>
              <p>RK45 tolerance controls estimated local integration error in field units, not total trajectory or interpolation error. Its bounded work can lag behind wall time; Diagnostics shows pending particles and queued time.</p>
              <p>Stopped markers: gray = expired, orange = outside domain, purple = missing data, red = tolerance or numerical failure. Active status coloring is green; step coloring runs from magenta (short) to green (long).</p>`}),h({id:`observatory-diagnostics`,title:`Diagnostics`,html:``,onRender:e=>(this.telemetryHost=e,this.renderTelemetry(),()=>{this.telemetryHost=null})}),this.makeGraphPanel(this.diagnostics.inspectorPanel.panel,`Graph`),this.makeGraphPanel(this.diagnostics.tracePanel.panel,`Trace`),h({id:`example-source`,title:`Source`,html:``,onRender:e=>{for(let[t,n]of[[`main.ts`,Ia],[`fields.ts`,La],[`globe.ts`,Ra]]){let r=document.createElement(`h3`);r.textContent=t;let i=document.createElement(`pre`);i.className=`observatory-source`,i.textContent=n,e.append(r,i)}}})]})})]}),this.redraw()}redraw(){this.manager.onRedraw({viewports:[],layers:[]})}updateTelemetry(e){this.telemetry=e,this.renderTelemetry()}destroy(){this.manager.finalize(),this.settingsPanel.finalize(),this.diagnostics.clear()}resetGraphDiagnostics(){this.diagnostics.clear();for(let e of this.graphNotices)this.updateGraphNotice(e)}updateGraphNotice(e){e.textContent=this.settings.integrator===`rk45`?`Live RK45 graph: reset counters and integrate adaptively; Cartesian queue modes also show full scans or persistent survivor preparation. Trace samples every 60 dispatches; copy nodes show CPU cost only. Counter readback and trail rendering are outside the graph.`:`Live compiled advection graph. Timings are sampled every 60 encodings; trail rendering is submitted separately.`}makeGraphPanel(e,t){return h({id:`observatory-${t.toLowerCase()}`,title:t,html:`<p data-graph-notice></p><div data-graph-panel></div>`,onRender:t=>{let n=t.querySelector(`[data-graph-notice]`),r=t.querySelector(`[data-graph-panel]`);return this.graphNotices.add(n),this.updateGraphNotice(n),v(r,e),()=>{this.graphNotices.delete(n),v(r,null)}}})}renderTelemetry(){if(!this.telemetryHost)return;let e=this.telemetry;if(!e){this.telemetryHost.textContent=`Initializing simulation…`;return}let t=e.traceResult,n=[[`Simulation time`,`${e.time.toFixed(2)} s`],[`Particles`,e.particleCount.toLocaleString()],[`Integrator`,e.integrator.toUpperCase()],[`Frame rate`,`${e.framesPerSecond} fps`],[`Queued time`,`${e.queuedTime.toFixed(2)} s`]];if(t){n.push([`Dispatch`,`${t.dispatchIndex} · ${t.isContinuation?`continuation`:`new horizon`}`],[`Target time`,`${t.targetTime.toFixed(2)} s`]),n.push([`Compute time`,t.gpuMilliseconds===void 0?`Timer unavailable`:`${t.gpuMilliseconds.toFixed(2)} ms`]);for(let[e,r]of[[`Active`,t.active],[`Pending`,t.pending],[`Expired`,t.expired],[`Outside domain`,t.outsideDomain],[`Missing data`,t.missingData],[`Tolerance failure`,t.toleranceFailure],[`Numerical failure`,t.numericalFailure],[`Accepted steps`,t.acceptedSteps],[`Rejected steps`,t.rejectedSteps],[`Scheduled integration slots`,t.scheduledParticles],[`Integration workgroups`,t.integrationWorkgroups],[`Counter readback bytes`,t.counterReadbackBytes]])n.push([e,r.toLocaleString()])}let r=document.createElement(`dl`);r.className=`observatory-telemetry`;for(let[e,t]of n){let n=document.createElement(`dt`);n.textContent=e;let i=document.createElement(`dd`);i.textContent=t,r.append(n,i)}let i=document.createElement(`p`);i.textContent=t?`Work counts describe the latest batch. Scheduled slots exclude the full-slot queue scan; GPU time includes it, but excludes counter readback and rendering. Pending particles may be at different intermediate times.`:`Frame rate measures the animation loop, not GPU compute time. Select RK45 for adaptive work and particle-state diagnostics.`,this.telemetryHost.replaceChildren(r,i)}makeSchema(){return{title:`Settings`,sections:[{id:`simulation`,name:``,settings:[{name:`field`,label:`Vector field`,type:`select`,persist:`none`,options:[{label:`Weather globe · synthetic`,value:`weather`},{label:`Pole-crossing globe · spherical`,value:`spherical`},{label:`GFS Atlantic · archived model winds`,value:`gfs`},{label:`Evolving double gyre`,value:`gyre`},{label:`C-grid gyre · face velocities`,value:`c-grid`},{label:`Vortex pair`,value:`vortex`},{label:`Meandering jet`,value:`jet`}]},...this.settings.field===`weather`||this.settings.field===`spherical`?[{name:`rotateGlobe`,label:`Rotate globe`,type:`boolean`,persist:`none`}]:[],{name:`particleCount`,label:`Particles`,type:`select`,persist:`none`,options:[{label:`65,536`,value:65536},{label:`262,144`,value:262144},{label:`1,048,576`,value:1048576}]},{name:`integrator`,label:`Integration`,type:`select`,persist:`none`,options:[{label:`Runge–Kutta 4`,value:`rk4`},{label:`Midpoint / RK2`,value:`rk2`},{label:`Adaptive RK45`,value:`rk45`}]},...this.settings.integrator===`rk45`?[{name:`tolerance`,label:`Local error tolerance`,type:`select`,persist:`none`,options:[{label:`1e-3 · exploratory`,value:.001},{label:`1e-5 · precise`,value:1e-5},{label:`1e-7 · demanding`,value:1e-7}]},{name:`scheduling`,label:`RK45 scheduling`,type:`select`,persist:`none`,options:[{label:`Dense · all slots`,value:`dense`},...this.settings.field===`spherical`?[]:[{label:`Active · GPU queue`,value:`active`}],{label:`Persistent · survivors`,value:`persistent`}]},{name:`dispatchesPerReadback`,label:`Dispatches per readback`,type:`select`,persist:`none`,options:[{label:`1 · interactive`,value:1},{label:`4`,value:4},{label:`16 · throughput`,value:16}]},...this.settings.field===`spherical`?[]:[{name:`coloring`,label:`Color by`,type:`select`,persist:`none`,options:[{label:`Speed`,value:`speed`},{label:`Accepted step size`,value:`step`},{label:`Particle status`,value:`status`}]}]]:[],{name:`timeScale`,label:`Time scale`,type:`number`,persist:`none`,min:.1,max:3,step:.1},{name:`exposure`,label:`Exposure`,type:`number`,persist:`none`,min:.15,max:1.5,step:.05},{name:`streakWidth`,label:`Streak width`,type:`number`,persist:`none`,min:.7,max:3,step:.1},{name:`trailPersistence`,label:`Trail persistence (s)`,type:`number`,persist:`none`,min:.2,max:2,step:.1},{name:`paused`,label:`Pause`,type:`boolean`,persist:`none`}]}]}}};function Q(e){return document.querySelector(`#`+e)}var $=Q(`flow`),Ba=Q(`status`),Va=`
struct View {size: vec4f, options: vec4f};
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<storage, read> current: array<vec4f>;
@group(0) @binding(2) var<storage, read> previous: array<vec4f>;
@group(0) @binding(3) var<storage, read> diagnostics: array<vec4f>;
const CORNERS = array<vec2f, 6>(vec2f(0,-1),vec2f(1,-1),vec2f(0,1),vec2f(0,1),vec2f(1,-1),vec2f(1,1));
struct Vertex {@builtin(position) position: vec4f, @location(0) color: vec3f, @location(1) edge: vec2f};
@vertex fn vertexMain(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Vertex {
  let particleCount = arrayLength(&current);
  let index = instance % particleCount;
  var wrapOffset = 0.0;
  if (instance >= particleCount) {wrapOffset = select(-1.0, 1.0, previous[index].x < 0.5);}
  var particle = current[index];
  var before = previous[index];
  if (instance >= particleCount) {wrapOffset = select(-1.0, 1.0, before.x < 0.5);}
  var displacement = particle.xy - before.xy;
  if (view.options.z > 0.5) {displacement.x -= round(displacement.x);}
  let velocity = length(displacement) / max(particle.z - before.z, 0.00001) * select(1.0, 3.0, view.options.z > 0.5);
  let corner = CORNERS[vertex];
  let aspect = view.size.x / view.size.y;
  let extent = select(1.8 * vec2f(min(1.0, 1.0 / aspect), min(1.0, aspect)), vec2f(2.0), view.options.z > 0.5);
  let direction = displacement * extent * view.size.xy;
  let normal = vec2f(-direction.y, direction.x) / max(length(direction), 0.001);
  var output: Vertex;
  let center = before.xy + displacement * corner.x + vec2f(wrapOffset, 0);
  output.position = vec4f((center - 0.5) * extent + normal * corner.y * view.size.z / view.size.xy, 0, 1);
  if (particle.z < 0.0 || particle.w != before.w) {output.position = vec4f(3,3,0,1);}
  let cold = mix(vec3f(0.05,0.16,0.42),vec3f(0.07,0.8,0.85),smoothstep(0.0,0.15,velocity));
  output.color = mix(cold,vec3f(1.0,0.68,0.3),smoothstep(0.15,0.3,velocity));
  if (view.options.y > 0.5) {
    let particleDiagnostics = diagnostics[index];
    if (view.options.x > 0.5 && view.options.x < 1.5) {
      let stepScale = clamp(log2(max(particleDiagnostics.w, 0.0001) / 0.0001) / log2(10000.0), 0.0, 1.0);
      output.color = mix(vec3f(0.7,0.12,0.7), vec3f(0.2,1.0,0.65), stepScale);
    }
    if (particleDiagnostics.z > 0.5) {
      output.position = vec4f((particle.xy + vec2f(wrapOffset, 0) - 0.5) * extent + vec2f((corner.x - 0.5) * 2.0, corner.y) * 3.0 / view.size.xy, 0, 1);
      output.color = vec3f(1.0,0.45,0.12);
      if (particleDiagnostics.z == 1.0) {output.color = vec3f(0.5);}
      if (particleDiagnostics.z == 3.0) {output.color = vec3f(0.85,0.2,0.85);}
      if (particleDiagnostics.z >= 4.0) {output.color = vec3f(1.0,0.1,0.15);}
    } else if (view.options.x > 1.5) {output.color = vec3f(0.2,1.0,0.65);}
  }
  output.color *= view.size.w * (0.25 + 0.75 * min(particle.z, 1.0));
  output.edge = corner;
  return output;
}
@fragment fn fragmentMain(input: Vertex) -> @location(0) vec4f {
  let opacity = (1.0 - abs(input.edge.y)) * (0.35 + 0.65 * input.edge.x);
  return vec4f(input.color * opacity, 1);
}`;try{let n=await t.createDevice({adapters:[e],optionalFeatures:[`timestamp-query`],createCanvasContext:{canvas:$,autoResize:!0},onError:e=>{throw e}}),r=n.createBuffer({byteLength:32,usage:O.UNIFORM|O.COPY_DST}),i,a,o=0,s=0,c=new va(n,{id:`fade-trails`,shaderLayout:{attributes:[],bindings:[{name:`view`,type:`uniform`,group:0,location:0}]},bindings:{view:r},source:`
struct Vertex {@builtin(position) position: vec4f};
@vertex fn vertexMain(@builtin(vertex_index) index: u32) -> Vertex {
 let corners = array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));
 var output: Vertex; output.position = vec4f(corners[index],0,1); return output;
}

struct View {size: vec4f, options: vec4f};
@group(0) @binding(0) var<uniform> view: View;
@fragment fn fragmentMain() -> @location(0) vec4f {return vec4f(0.018,0.035,0.055,view.options.w);}`,vertexCount:3,parameters:{blend:!0,blendColorSrcFactor:`src-alpha`,blendColorDstFactor:`one-minus-src-alpha`,depthWriteEnabled:!1}}),l=await d(`earth.jpg`),u=n.createTexture({id:`weather-earth`,width:l.width,height:l.height,data:l,format:`rgba8unorm`,usage:j.SAMPLE|j.COPY_DST|j.RENDER,sampler:{minFilter:`linear`,magFilter:`linear`,addressModeU:`repeat`,addressModeV:`clamp-to-edge`}});l.close();let f=n.createBuffer({byteLength:32,usage:O.UNIFORM|O.COPY_DST}),p=new va(n,{id:`present-trails`,source:`
struct Vertex {@builtin(position) position: vec4f};
@vertex fn vertexMain(@builtin(vertex_index) index: u32) -> Vertex {
 let corners = array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));
 var output: Vertex; output.position = vec4f(corners[index],0,1); return output;
}
`+ba,vertexCount:3,shaderLayout:{attributes:[],bindings:[{name:`history`,type:`texture`,group:0,location:0},{name:`earth`,type:`texture`,group:0,location:1},{name:`presentation`,type:`uniform`,group:0,location:3}]},bindings:{earth:u,presentation:f}}),m=-.4,h=0,g;$.style.touchAction=`none`,$.addEventListener(`pointerdown`,e=>{M.settings.field!==`weather`&&M.settings.field!==`spherical`||(g={horizontal:e.clientX,vertical:e.clientY},$.setPointerCapture(e.pointerId))}),$.addEventListener(`pointermove`,e=>{g!==void 0&&(m-=(e.clientX-g.horizontal)*.006,h=Math.max(-Math.PI/2,Math.min(Math.PI/2,h+(e.clientY-g.vertical)*.006)),g={horizontal:e.clientX,vertical:e.clientY})});let _=()=>{g=void 0};$.addEventListener(`pointerup`,_),$.addEventListener(`pointercancel`,_),$.addEventListener(`lostpointercapture`,_);function v(){i&&o===$.width&&s===$.height||(i?.destroy(),a?.destroy(),o=$.width,s=$.height,a=n.createTexture({width:o,height:s,format:`rgba16float`,usage:j.RENDER|j.SAMPLE}),i=n.createFramebuffer({colorAttachments:[a]}),n.beginRenderPass({framebuffer:i,clearColor:[.018,.035,.055,1]}).end(),n.submit(),p.setBindings({history:a}))}let y,x=`gyre`,S=`rk4`,C=262144,T=!1,E=0,ee=0,D,k,A,M=new za(Q(`observatory-panels`),e=>{T||=e,N()},()=>{T=!0});function N(){let e=x!==`spherical`&&S===`rk45`?M.settings.coloring:`speed`;Q(`legend-low`).textContent=e===`step`?`SHORT STEP`:e===`status`?`ACTIVE`:`LOW VELOCITY`,Q(`legend-high`).textContent=e===`step`?`LONG STEP`:e===`status`?`STOPPED`:`HIGH`,Q(`legend-ramp`).style.background=e===`step`?`linear-gradient(90deg,#b31fb3,#33ffa6)`:e===`status`?`linear-gradient(90deg,#33ffa6,#888,#ff731f,#d933d9,#ff1a26)`:`linear-gradient(90deg,#164d9b,#24d8db,#c7e9a0,#ffb365)`}let P=.25,te=performance.now();function ne(){M.resetGraphDiagnostics(),ee=0,k?.destroy(),A?.destroy(),A=void 0,y?.destroy(),P=.25,te=performance.now(),x=M.settings.field,S=M.settings.integrator,C=M.settings.particleCount,E=0,D=void 0;let e={input:x===`c-grid`?Na():Ma(x,0),...x===`gyre`||x===`weather`?{nextInput:Ma(x,P),timeRange:[0,P]}:{},bounds:[0,0,1,1],periodicLongitude:x===`weather`,lifetime:45};if(x===`spherical`){let e={input:Pa(0),nextInput:Pa(P),timeRange:[0,P],positions:Fa(C),maximumTimeStep:1/30,radius:1};y=S===`rk45`?new Z(n,{...e,tolerance:M.settings.tolerance,maximumAttempts:16,scheduling:M.settings.scheduling===`persistent`?`persistent`:`dense`,dispatchesPerReadback:M.settings.dispatchesPerReadback}):new Oa(n,{...e,integrator:S===`rk2`?`rk2`:`rk4`}),A=new ja(n,C),A.capture(y.output,y.time,M.settings.trailPersistence)}else if(S===`rk45`){let t=new Float32Array(C*2),r=Math.ceil(Math.sqrt(C));for(let e=0;e<C;e++)t[e*2]=(e%r+.5)/r,t[e*2+1]=(Math.floor(e/r)+.5)/r;y=new b(n,{...e,positions:t,tolerance:M.settings.tolerance,maximumAttempts:16,scheduling:M.settings.scheduling,dispatchesPerReadback:M.settings.dispatchesPerReadback})}else y=new Ta(n,{...e,particleCount:C,seed:17,integrator:S===`rk2`?`rk2`:`rk4`}),y.step(0);M.updateTelemetry({time:y.time,queuedTime:E,particleCount:C,integrator:S,framesPerSecond:0,traceResult:D}),N(),k=new va(n,{id:`scientific-flow-streaks`,source:Va,vertexCount:6,instanceCount:M.settings.particleCount*(x===`weather`?2:1),shaderLayout:{attributes:[],bindings:[{name:`view`,type:`uniform`,group:0,location:0},{name:`current`,type:`read-only-storage`,group:0,location:1,visibility:1},{name:`previous`,type:`read-only-storage`,group:0,location:2,visibility:1},{name:`diagnostics`,type:`read-only-storage`,group:0,location:3,visibility:1}]},parameters:{blend:!0,blendColorOperation:`add`,blendColorSrcFactor:`one`,blendColorDstFactor:`one`,depthWriteEnabled:!1}}),o=0,v()}let F=new URLSearchParams(location.search).get(`benchmarkScheduling`),I=F===`dense`||F===`persistent`?F:void 0,re=[],ie=0,ae=0;(I===`dense`||I===`persistent`)&&Object.assign(M.settings,{field:`spherical`,integrator:`rk45`,scheduling:I,dispatchesPerReadback:16,particleCount:65536,paused:!1,timeScale:1}),ne();let L=0,oe=performance.now(),R=0,se=!1,z;async function ce(e){if(!se)try{T&&=(ne(),!1);let a=Math.min(.1,Math.max(0,(e-te)/1e3)),o=I?1/30:a*M.settings.timeScale;if(te=e,v(),M.redraw(),!M.settings.paused){E+=o;let e=!0;for(;E>0||(y instanceof b||y instanceof Z)&&y.hasPendingWork;){(x===`gyre`||x===`weather`||x===`spherical`)&&y.remainingTime===0&&!((y instanceof b||y instanceof Z)&&y.hasPendingWork)&&(P+=.25,y instanceof Oa||y instanceof Z?y.setNextSnapshot(Pa(P),P):y.setNextSnapshot(Ma(x,P),P)),o=x===`gyre`||x===`weather`||x===`spherical`?Math.min(E,y.remainingTime):E;let s=y instanceof Ta||y instanceof Oa?y:void 0,l=s&&ee++%60==0&&n.features.has(`timestamp-query`)?n.createQuerySet({type:`timestamp`,count:2}):void 0,u;try{try{var t=si();let d=t.u(s?new w(n.createCommandEncoder({timeProfilingQuerySet:l})):void 0);if(y instanceof b||y instanceof Z){y.hasPendingWork?D=await y.continue():(E-=o,D=await y.advance(o));for(let e of D.encodings)M.diagnostics.record(y.commandGraph,e)}else if(s&&d){let e=Math.max(1,Math.ceil(o/s.maximumTimeStep));u=s.record(d,o/e,e)}if(se)return;r.write(new Float32Array([$.width,$.height,M.settings.streakWidth,M.settings.exposure*1.2*65536*(x===`c-grid`?.08:1)/C,M.settings.coloring===`step`?1:M.settings.coloring===`status`?2:0,+(S===`rk45`),x===`spherical`?2:+(x===`weather`),1-Math.exp(-a/M.settings.trailPersistence)]));let f=u?.output??y.output;k.setBindings({view:r,current:f,previous:u?.previous??y.previous,diagnostics:y instanceof b||y instanceof Z?y.diagnostics:f});let p=(d?.commandEncoder??n.commandEncoder).beginRenderPass({framebuffer:i,clearColor:!1});e&&c.draw(p),A||k.draw(p),p.end(),d&&s&&u?(d.submit(),d.complete(),E-=o,M.diagnostics.record(s.commandGraph,u.encoding,l)):n.submit()}catch(e){t.e=e}finally{t.d()}}catch(e){throw l?.destroy(),e}if(e=!1,y instanceof b||y instanceof Z)break}}(x===`weather`||x===`spherical`)&&M.settings.rotateGlobe&&!M.settings.paused&&g===void 0&&(m+=a*.06),f.write(new Float32Array([$.width,$.height,m,x===`spherical`?2:+(x===`weather`),h,0,0,0]));let s=M.settings.trailPersistence*Math.max(M.settings.timeScale,.01);A?.capture(y.output,y.time,s);let l=n.beginRenderPass({clearColor:[.018,.035,.055,1]});if(p.draw(l),A&&A.draw(l,{width:$.width,height:$.height,longitude:m,latitude:h,time:y.time,duration:s,widthPixels:M.settings.streakWidth,exposure:M.settings.exposure}),l.end(),n.submit(),I&&(ie++,ie>60&&re.push(e-ae),ae=e,re.length===180)){let e=[...re].sort((e,t)=>e-t),t=document.createElement(`pre`);t.id=`globe-benchmark-result`,t.textContent=JSON.stringify({scheduling:I,width:$.width,height:$.height,particleCount:C,time:y.time,queuedTime:E,meanMilliseconds:e.reduce((e,t)=>e+t,0)/e.length,medianMilliseconds:e[90],p95Milliseconds:e[170],frameMilliseconds:re}),document.body.append(t);return}L++,e-oe>500&&(Ba.textContent=`${C.toLocaleString()} particles · ${Math.round(L*1e3/(e-oe))} fps · ${S.toUpperCase()}${x===`weather`?` · synthetic winds · drag to rotate`:``}${M.settings.paused?` · paused`:``}`,M.updateTelemetry({time:y.time,queuedTime:E,particleCount:C,integrator:S,framesPerSecond:Math.round(L*1e3/(e-oe)),traceResult:D}),L=0,oe=e),R=requestAnimationFrame(e=>{z=ce(e)})}catch(e){Ha(e)}}R=requestAnimationFrame(e=>{z=ce(e)}),window.addEventListener(`pagehide`,()=>{se=!0,cancelAnimationFrame(R),(z??Promise.resolve()).then(()=>{M.destroy(),k.destroy(),A?.destroy(),y.destroy(),r.destroy(),c.destroy(),p.destroy(),f.destroy(),u.destroy(),i.destroy(),a.destroy(),n.destroy()})},{once:!0})}catch(e){Ha(e)}function Ha(e){let t=Q(`error`);t.hidden=!1,t.textContent=`The observatory requires WebGPU. Open this example in a browser with WebGPU enabled. ${String(e)}`,Ba.textContent=`Simulation unavailable`}