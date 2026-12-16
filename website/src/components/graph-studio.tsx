// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import React, {useEffect,useRef} from 'react';

/** Load the standalone workbench only when its example page is mounted. */
export default function GraphStudio(){
 const root=useRef<HTMLDivElement>(null);
 useEffect(()=>{
   let unmounted=false;
   let dispose:(()=>void)|undefined;
   import('../../../examples/v10/gpu-graph-studio/src/app').then(({mountStudio})=>{
     if(root.current&&!unmounted)dispose=mountStudio(root.current);
   }).catch(error=>{if(root.current&&!unmounted)root.current.textContent=String(error);});
   return ()=>{unmounted=true;dispose?.();};
 },[]);
 return <div ref={root}/>;
}
