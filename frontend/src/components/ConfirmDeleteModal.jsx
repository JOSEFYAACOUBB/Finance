import React from 'react';
import { HiOutlineExclamation, HiOutlineTrash, HiOutlineX } from 'react-icons/hi';

const ConfirmDeleteModal = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirmer la suppression',
  message = 'Êtes-vous sûr de vouloir supprimer cet élément ? Cette action est irréversible.',
  itemName = '',
  loading = false
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(8px)' }}
    >
      <div
        className="bg-white w-full rounded-3xl shadow-2xl overflow-hidden flex flex-col transform transition-all duration-200 animate-in fade-in zoom-in-95"
        style={{ maxWidth: 440 }}
      >
        {/* Top Header / Close button */}
        <div className="flex justify-end p-4 pb-0">
          <button
            onClick={onClose}
            disabled={loading}
            className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500 transition-colors disabled:opacity-50"
          >
            <HiOutlineX className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="px-6 pb-6 text-center">
          {/* Danger Icon Badge */}
          <div className="w-16 h-16 rounded-2xl bg-rose-50 border-2 border-rose-100 flex items-center justify-center text-rose-500 mx-auto mb-4 shadow-inner">
            <HiOutlineExclamation className="w-8 h-8" />
          </div>

          <h3 className="text-xl font-bold text-gray-900 mb-2">
            {title}
          </h3>

          <p className="text-sm text-gray-500 mb-4 leading-relaxed">
            {message}
          </p>

          {itemName && (
            <div className="bg-rose-50/70 border border-rose-200/80 rounded-2xl px-4 py-3 mb-6 text-left">
              <span className="text-xs uppercase font-semibold tracking-wider text-rose-500 block mb-0.5">Élément concerné</span>
              <p className="text-sm font-bold text-rose-900 truncate">
                {itemName}
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 py-3 px-4 text-sm font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-2xl transition-colors disabled:opacity-50"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={loading}
              className="flex-1 py-3 px-4 text-sm font-bold text-white bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 rounded-2xl shadow-lg shadow-rose-500/20 hover:shadow-rose-500/30 transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <svg className="animate-spin w-4 h-4 text-white" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                  </svg>
                  <span>Suppression...</span>
                </>
              ) : (
                <>
                  <HiOutlineTrash className="w-4 h-4" />
                  <span>Supprimer</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDeleteModal;
