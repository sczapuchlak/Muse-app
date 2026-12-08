import React from 'react';
import {router} from 'expo-router';
import {ModuleNav} from '@native/components/ModuleNav';
/** Only the two public Web sections; legacy Notes records/routes remain intact. */
export function MindspaceNav({current}:{current:'board'|'spaces'}){return <ModuleNav ns="mindspace" ids={{spaces:'lists'}} value={current} tabs={[{id:'board',label:'Sticky Board',icon:'lightbulb'},{id:'spaces',label:'Spaces',icon:'list'}]} onChange={id=>router.replace(id==='spaces'?'/mindspace/spaces':'/mindspace/board')}/>;}
