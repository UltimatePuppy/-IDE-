export type Capability = 'services' | 'events' | 'commands';
export interface Manifest { id:string; version:string; apiVersion:1; dependencies?:string[]; capabilities?:Capability[]; }
export interface ModuleContext {
  services:{register(id:string,value:unknown):()=>void;get(id:string):unknown};
  commands:{register(id:string,fn:(...args:unknown[])=>unknown):()=>void;execute(id:string,...args:unknown[]):unknown};
  events:{on(id:string,fn:(value:unknown)=>void):()=>void;emit(id:string,value:unknown):void};
}
export interface IModule { manifest:Manifest; activate(context:ModuleContext):void|Promise<void>; deactivate?():void|Promise<void>; dispose?():void|Promise<void>; }
export declare class OrbitCore {
  register(module:IModule):void;
  activate(id:string):Promise<void>;deactivate(id:string):Promise<void>;remove(id:string):Promise<void>;
  service(id:string):unknown;execute(id:string,...args:unknown[]):unknown;emit(id:string,value:unknown):void;
  list():{id:string;version:string;status:string}[];diagnostics():{id:string;message:string}[];
}
