import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export function Modal({ open, onClose, title, size = 'md', children }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const onCloseEvt = () => { d.returnValue = ''; onClose?.(); };
    d.addEventListener('close', onCloseEvt);
    return () => d.removeEventListener('close', onCloseEvt);
  }, [onClose]);

  return (
    <dialog ref={ref} closedby="any" aria-labelledby={titleId} className={`modal ${size === 'lg' ? 'modal-lg' : size === 'sm' ? 'modal-sm' : ''}`}>
      <div className="modal-header">
        <h1 id={titleId}>{title}</h1>
        <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
          <X size={17} />
        </button>
      </div>
      {open ? children : null}
    </dialog>
  );
}
