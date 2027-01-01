import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { SUBJECT_COLORS, type Subject } from '../types/study';

interface SubjectModalProps {
  open: boolean;
  editingSubject: Subject | null;
  onClose: () => void;
  onSave: (name: string, color: string, existingId?: string) => void;
}

export function SubjectModal({
  open,
  editingSubject,
  onClose,
  onSave,
}: SubjectModalProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(SUBJECT_COLORS[0].hex);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setName(editingSubject?.name ?? '');
      setColor(editingSubject?.color ?? SUBJECT_COLORS[0].hex);
      setError('');
    }
  }, [open, editingSubject]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Informe o nome da matéria.');
      return;
    }
    onSave(trimmed, color, editingSubject?.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 dark:bg-black/60 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="subject-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-xl animate-panel-in"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200/80 dark:border-slate-800">
          <h3
            id="subject-modal-title"
            className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {editingSubject ? 'Editar matéria' : 'Nova matéria'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          <div>
            <label
              htmlFor="subject-name-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Nome da matéria
            </label>
            <input
              id="subject-name-input"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ex.: Geografia, Inglês, Cálculo I"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30 dark:focus:ring-[#6382FF]/40"
            />
            {error && (
              <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{error}</p>
            )}
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Cor de identificação
            </span>
            <div className="grid grid-cols-4 gap-2">
              {SUBJECT_COLORS.map((swatch) => {
                const selected = color.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    onClick={() => setColor(swatch.hex)}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs transition-colors ${
                      selected
                        ? 'border-slate-900 dark:border-slate-100 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium'
                        : 'border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-[3px] shrink-0"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <span className="truncate">{swatch.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[#3B5BDB] hover:bg-[#2F4BC4] dark:bg-[#6382FF] dark:hover:bg-[#7B96FF] text-white transition-colors"
            >
              {editingSubject ? 'Salvar alterações' : 'Criar matéria'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
