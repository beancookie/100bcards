// Translate at render time, retaining source text for a later language change.
export function createDomTranslator(translateText) {
  const sources=new WeakMap(),attributes=['aria-label','title','placeholder','alt'];
  const skip=node=>node.closest?.('script,style,[data-i18n="manual"],#binderSort');
  function apply(node,key,read,write){
    const value=read(),known=sources.get(node)?.[key];
    const source=known&&value===known.output?known.source:value;
    if(!source)return;
    const output=translateText(source);
    const record=sources.get(node)??{};
    record[key]={source,output};sources.set(node,record);
    if(output!==value)write(output);
  }
  function element(node){
    for(const key of attributes)if(node.hasAttribute(key))apply(node,key,()=>node.getAttribute(key),text=>node.setAttribute(key,text));
  }
  function translate(root){
    if(skip(root.nodeType===3?root.parentElement:root))return;
    if(root.nodeType===1)element(root);
    if(root.nodeType===3){apply(root,'text',()=>root.nodeValue,text=>{root.nodeValue=text;});return;}
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT,{
      acceptNode:node=>node.nodeType===1&&skip(node)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT,
    });
    let node;
    while((node=walker.nextNode())){
      if(node.nodeType===1)element(node);
      else apply(node,'text',()=>node.nodeValue,text=>{node.nodeValue=text;});
    }
  }
  function restore(root){
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
    let node=root;
    do{
      const record=sources.get(node);
      if(record){
        if(record.text&&node.nodeValue===record.text.output)node.nodeValue=record.text.source;
        for(const key of attributes)if(record[key]&&node.getAttribute(key)===record[key].output)node.setAttribute(key,record[key].source);
        sources.delete(node);
      }
    }while((node=walker.nextNode()));
  }
  return {
    translate,restore,
    html(node,value){node.innerHTML=value;translate(node);return value;},
    text(node,value){node.textContent=value;translate(node);return value;},
    attribute(node,key,value){node.setAttribute(key,value);translate(node);return value;},
  };
}
