// Trusted bundled modules only. Capabilities are API guards, not a sandbox.
export class OrbitCore {
  #modules = new Map(); #services = new Map(); #commands = new Map(); #events = new Map();
  #queue = Promise.resolve(); #diagnostics = [];
  constructor() {
    this.#modules.set('orbit.core', {manifest:{id:'orbit.core',version:'1.0.0',apiVersion:1,dependencies:[],capabilities:[]},status:'active',resources:[]});
  }
  #record(id, error) { this.#diagnostics.push({id,message:String(error?.message || error)}); if(this.#diagnostics.length>100)this.#diagnostics.shift(); }
  diagnostics() { return this.#diagnostics.map(x=>({...x})); }
  list() { return [...this.#modules.values()].map(m=>({id:m.manifest.id,version:m.manifest.version,status:m.status})); }
  register(module) {
    const m=module?.manifest;
    if(!m || !/^[a-z][a-z0-9.-]*$/.test(m.id) || !/^\d+\.\d+\.\d+$/.test(m.version) || m.apiVersion!==1 || typeof module.activate!=='function')throw Error('Invalid module manifest/API');
    if(this.#modules.has(m.id))throw Error('Duplicate module: '+m.id);
    const dependencies=m.dependencies??[], capabilities=m.capabilities??[];
    if(!Array.isArray(dependencies)||dependencies.some(x=>typeof x!=='string')||new Set(dependencies).size!==dependencies.length)throw Error('Invalid dependencies');
    if(!Array.isArray(capabilities)||capabilities.some(x=>!['services','events','commands'].includes(x)))throw Error('Invalid capabilities');
    this.#modules.set(m.id,{module,manifest:{...m,dependencies:[...dependencies],capabilities:[...capabilities]},status:'registered',resources:[]});
  }
  #serial(task) { const result=this.#queue.then(task);this.#queue=result.catch(()=>{});return result; }
  #get(id) { const m=this.#modules.get(id);if(!m)throw Error('Missing module: '+id);return m; }
  #order(id, visiting=new Set(), done=new Set(), order=[]) {
    if(visiting.has(id))throw Error('Dependency cycle: '+id);
    if(done.has(id))return order;
    const m=this.#get(id);visiting.add(id);
    for(const dependency of m.manifest.dependencies)this.#order(dependency,visiting,done,order);
    visiting.delete(id);done.add(id);order.push(m);return order;
  }
  #context(m) {
    let alive=true;
    const check=cap=>{if(!alive)throw Error('Disposed module context');if(!m.manifest.capabilities.includes(cap))throw Error('Capability denied: '+cap);};
    const own=fn=>{let live=true;const release=()=>{if(live){live=false;fn();}};m.resources.push(release);return release;};
    m.resources.push(()=>{alive=false;});
    const put=(map,id,value,cap)=>{check(cap);if(typeof id!=='string'||!id||map.has(id))throw Error('Duplicate or invalid registration: '+id);map.set(id,value);return own(()=>map.delete(id));};
    return Object.freeze({
      services:Object.freeze({register:(id,value)=>put(this.#services,id,value,'services'),get:id=>{check('services');return this.service(id);}}),
      commands:Object.freeze({register:(id,fn)=>{if(typeof fn!=='function')throw Error('Invalid command');return put(this.#commands,id,fn,'commands');},execute:(id,...args)=>{check('commands');return this.execute(id,...args);}}),
      events:Object.freeze({on:(id,fn)=>{check('events');if(typeof fn!=='function')throw Error('Invalid listener');const listeners=this.#events.get(id)??new Set();this.#events.set(id,listeners);listeners.add(fn);return own(()=>{listeners.delete(fn);if(!listeners.size)this.#events.delete(id);});},emit:(id,value)=>{check('events');this.emit(id,value);}})
    });
  }
  service(id) {if(!this.#services.has(id))throw Error('Missing service: '+id);return this.#services.get(id);}
  execute(id,...args) {if(!this.#commands.has(id))throw Error('Missing command: '+id);return this.#commands.get(id)(...args);}
  emit(id,value) {for(const fn of [...(this.#events.get(id)??[])]){try{Promise.resolve(fn(value)).catch(e=>this.#record('event:'+id,e));}catch(e){this.#record('event:'+id,e);}}}
  async #cleanup(m) {
    const errors=[];
    for(const name of ['deactivate','dispose']){try{await m.module?.[name]?.();}catch(e){errors.push(e);}}
    for(const release of m.resources.splice(0).reverse()){try{release();}catch(e){errors.push(e);}}
    for(const error of errors)this.#record(m.manifest.id,error);
    m.status=errors.length?'failed':'inactive';
  }
  activate(id) {return this.#serial(async()=>{
    const order=this.#order(id),started=[];
    try {for(const m of order){if(m.status==='active')continue;m.status='activating';started.push(m);await m.module.activate(this.#context(m));m.status='active';}}
    catch(error){for(const m of started.reverse())await this.#cleanup(m);this.#get(id).status='failed';this.#record(id,error);throw error;}
  });}
  #canStop(id) {
    if(id==='orbit.core')throw Error('Orbit Core cannot be disabled or removed');
    this.#get(id);
    for(const m of this.#modules.values())if(m.status==='active'&&m.manifest.dependencies.includes(id))throw Error('Active dependent: '+m.manifest.id);
  }
  deactivate(id) {return this.#serial(async()=>{this.#canStop(id);const m=this.#get(id);if(m.status==='active')await this.#cleanup(m);});}
  remove(id) {return this.#serial(async()=>{this.#canStop(id);const m=this.#get(id);if(m.status==='active')await this.#cleanup(m);this.#modules.delete(id);});}
}
