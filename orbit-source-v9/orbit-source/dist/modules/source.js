// Offsets refer to the original file so untouched markup keeps its formatting.
const voidTags = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
export function inspectSource(source) {
  const pattern = /<!--[\s\S]*?-->|<![^>]*>|<\/?([a-z][\w:-]*)\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
  const nodes = [], stack = [], inserts = [];
  let match;
  while ((match = pattern.exec(source))) {
    if (!match[1]) continue;
    const tag = match[1].toLowerCase();
    if (match[0][1] === '/') {
      const index = stack.findLastIndex(node => node.tag === tag);
      if (index >= 0) {
        Object.assign(stack[index], {close:match.index, end:pattern.lastIndex});
        stack.length = index;
      }
      continue;
    }
    const node = {tag, start:match.index, openEnd:pattern.lastIndex, close:pattern.lastIndex, end:pattern.lastIndex, complete:voidTags.has(tag)};
    nodes.push(node);
    inserts.push([match.index + 1 + match[1].length, nodes.length - 1]);
    if (!node.complete) stack.push(node);
    if (['script','style','textarea','title'].includes(tag)) {
      const closing = new RegExp('</' + tag + '\\s*>','ig');
      closing.lastIndex = pattern.lastIndex;
      pattern.lastIndex = closing.exec(source)?.index ?? source.length;
    }
  }
  let marked = source;
  for (const [offset,id] of inserts.reverse()) marked = marked.slice(0,offset) + ' data-orbit-source="'+id+'"' + marked.slice(offset);
  return {nodes,marked};
}
export function escaped(value) {
  return String(value).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
export function attributes(open, changes) {
  const attrs = /\s+([^\s=/>]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/g;
  const remaining = new Map(Object.entries(changes));
  const render = (key,val) => val == null ? '' : ' '+key+'="'+escaped(val)+'"';
  const updated = open.replace(attrs,(original,key)=>{
    key = key.toLowerCase();
    if (!remaining.has(key)) return original;
    const value = remaining.get(key); remaining.delete(key);
    return render(key,value);
  });
  return updated.replace(/\/?>$/,end=>Array.from(remaining,([k,v])=>render(k,v)).join('')+end);
}
