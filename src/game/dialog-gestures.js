// Ignore only the synthetic backdrop click that opened a dialog on touch.
export function initDialogGestures(){
    var dialog = document.getElementById('dialog');
    if(dialog && typeof MutationObserver !== 'undefined'){
      var lastDownAt = -1, lastDownType = '', openAt = -1;
      document.addEventListener('pointerdown', function(ev){
        lastDownAt = performance.now();
        lastDownType = ev.pointerType || '';
      }, true);
      new MutationObserver(function(muts){
        muts.forEach(function(m){
          if(m.attributeName === 'open') openAt = dialog.open ? performance.now() : -1;
        });
      }).observe(dialog, {attributes:true, attributeFilter:['open']});
      document.addEventListener('click', function(ev){
        if(!dialog.open) return;
        if(ev.target !== dialog) return;
        if(performance.now() - openAt >= 500) return;
        if(!(lastDownAt < openAt) || lastDownType !== 'touch') return;
        ev.stopPropagation();
        ev.preventDefault();
      }, true);
    }
  }
