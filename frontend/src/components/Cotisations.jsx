import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import Navbar from './Navbar';
import ConfirmDeleteModal from './ConfirmDeleteModal';
import {
  fetchMembres,
  fetchCotisations,
  createCotisation,
  deleteCotisation,
  createMembre,
  updateMembre,
  deleteMembre
} from '../lib/api';
import {
  HiOutlineUserGroup,
  HiOutlineCheckCircle,
  HiOutlineCash,
  HiOutlineCalendar,
  HiOutlineClock,
  HiOutlineClipboardList,
  HiOutlineInbox,
  HiOutlineUser,
  HiOutlineTrash
} from 'react-icons/hi';

// ─── Helpers ────────────────────────────────────────────────────────────────

const currentYear = new Date().getFullYear();
const currentWeek = (() => {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  return Math.ceil(((now - start) / 86400000 + start.getDay() + 1) / 7);
})();

function StatusBadge({ paiement }) {
  if (!paiement) return null;
  const { status, semestres_payes, semaines_payees } = paiement;

  if (status === 'annee') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
        Payé — Année complète
      </span>
    );
  }
  if (status === 'annee_via_semestres') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
        Payé — S1 + S2
      </span>
    );
  }
  if (status === 'partiel_semestre') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
        Sem. {semestres_payes.join(', ')} payé
      </span>
    );
  }
  if (status === 'partiel_semaine') {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
        <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
        {semaines_payees.length} sem. payée{semaines_payees.length > 1 ? 's' : ''}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700 border border-red-200">
      <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
      Non payé
    </span>
  );
}

const PERIODE_OPTIONS = [
  { value: 'semaine', label: 'Hebdomadaire', sub: '1 TND / sem.', icon: '📅' },
  { value: 'semestre', label: 'Semestriel', sub: '10 TND / sem.', icon: '🎓' },
  { value: 'annee', label: 'Annuel', sub: '20 TND / an', icon: '🏆' },
];

const CAP_ANNUEL = 20;
const TOTAL_SEMAINES = 10;

function PaiementModal({ membre, annee, onClose, onSaved, isAdmin }) {
  const queryClient = useQueryClient();
  const [periode, setPeriode] = useState('semaine');
  const [semestre, setSemestre] = useState(1);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [weekLoading, setWeekLoading] = useState(null);

  const { data: cotisationsList = [] } = useQuery({
    queryKey: ['cotisations', { membre_id: membre.id, annee }],
    queryFn: () => fetchCotisations({ membre_id: membre.id, annee }),
  });

  // Calculate stats from query data
  let totalPaid = 0;
  const wPayees = [];
  const sPayes = [];
  let isAnn = false;

  cotisationsList.forEach(c => {
    const amt = parseFloat(c.montant) || 0;
    totalPaid += amt;
    if (c.periode === 'semaine' && c.semaine) wPayees.push(c.semaine);
    if (c.periode === 'semestre' && c.semestre) sPayes.push(c.semestre);
    if (c.periode === 'annee') isAnn = true;
  });

  const semaines = wPayees.sort((a, b) => a - b);
  const semestres = [...new Set(sPayes)];
  const anneePayee = isAnn;

  const remaining = Math.max(0, CAP_ANNUEL - totalPaid);
  const capAtteint = totalPaid >= CAP_ANNUEL;
  const progressPct = Math.min(100, Math.round((totalPaid / CAP_ANNUEL) * 100));

  const saveMutation = useMutation({
    mutationFn: createCotisation,
    onSuccess: () => {
      toast.success('Paiement enregistré');
      queryClient.invalidateQueries({ queryKey: ['cotisations'] });
      queryClient.invalidateQueries({ queryKey: ['membres'] });
      if (onSaved) onSaved();
    },
    onError: (err) => {
      toast.error(err.message || 'Erreur enregistrement');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCotisation,
    onSuccess: () => {
      toast.success('Paiement supprimé');
      queryClient.invalidateQueries({ queryKey: ['cotisations'] });
      queryClient.invalidateQueries({ queryKey: ['membres'] });
      setConfirmDelete(null);
      if (onSaved) onSaved();
    },
    onError: (err) => {
      toast.error(err.message || 'Erreur lors de la suppression');
    }
  });

  const submitLoading = saveMutation.isPending;
  const deleteLoading = deleteMutation.isPending;

  const promptDeleteCotisation = (cotId, desc) => {
    if (!isAdmin) return;
    setConfirmDelete({ cotId, desc });
  };

  const handleConfirmDeleteCotisation = () => {
    if (!confirmDelete || deleteLoading) return;
    deleteMutation.mutate(confirmDelete.cotId);
  };

  const handleWeekClick = (s) => {
    if (!isAdmin) return;
    if (semaines.includes(s)) {
      const cot = cotisationsList.find(c => c.periode === 'semaine' && c.semaine === s);
      if (cot) promptDeleteCotisation(cot.id, `Semaine ${s} (1 TND)`);
      else toast.error('Paiement semaine non trouvé');
      return;
    }

    if (capAtteint) { toast.error('Plafond de 20 TND atteint'); return; }
    if (totalPaid + 1 > CAP_ANNUEL) { toast.error(`Il reste ${remaining.toFixed(2)} TND — impossible d'ajouter 1 TND`); return; }

    setWeekLoading(s);
    saveMutation.mutate(
      { membre_id: membre.id, periode: 'semaine', annee, semaine: s, montant: 1 },
      { onSettled: () => setWeekLoading(null) }
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    const montant = periode === 'semestre' ? 10 : 20;
    if (capAtteint) { toast.error('Plafond de 20 TND atteint'); return; }
    if (totalPaid + montant > CAP_ANNUEL) {
      toast.error(`Il reste ${remaining.toFixed(2)} TND — impossible d'ajouter ${montant} TND`);
      return;
    }
    const body = { membre_id: membre.id, periode, annee, montant };
    if (periode === 'semestre') body.semestre = semestre;
    saveMutation.mutate(body);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100 flex-shrink-0">
          <div>
            <h2 className="text-lg font-bold text-gray-800">Cotisation</h2>
            <p className="text-sm text-gray-500">{membre.prenom} {membre.nom} — {annee}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Progress bar — Annual cap */}
          <div className="px-5 pt-4 pb-2">
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Plafond annuel</span>
              <span className={`text-sm font-bold ${capAtteint ? 'text-red-500' : 'text-emerald-600'}`}>
                {totalPaid.toFixed(2)} / {CAP_ANNUEL} TND
              </span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
              <div
                className={`h-3 rounded-full transition-all duration-500 ${capAtteint ? 'bg-red-400' : 'bg-gradient-to-r from-emerald-400 to-emerald-600'}`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            {capAtteint ? (
              <p className="text-xs text-red-500 font-semibold mt-1.5 flex items-center gap-1">
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                Plafond de 20 TND atteint — supprimez un paiement ci-dessous pour libérer le plafond.
              </p>
            ) : (
              <p className="text-xs text-gray-400 mt-1">Reste : <span className="font-semibold text-gray-600">{remaining.toFixed(2)} TND</span></p>
            )}
          </div>

          {/* Type tabs */}
          <div className="flex gap-2 px-5 pb-4 pt-3 border-b border-gray-100">
            {PERIODE_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => setPeriode(opt.value)}
                className={`flex-1 flex flex-col items-center py-2.5 rounded-xl border-2 text-center transition-all duration-150 ${
                  periode === opt.value
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                    : 'border-gray-200 text-gray-500 hover:border-gray-300'
                }`}
              >
                <span className="text-lg">{opt.icon}</span>
                <span className="text-xs font-bold mt-0.5">{opt.label}</span>
                <span className="text-xs opacity-70">{opt.sub}</span>
              </button>
            ))}
          </div>

          {/* ── Weekly grid ── */}
          {periode === 'semaine' && (
            <div className="p-5">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
                {isAdmin ? 'Cliquer pour payer (gris) ou annuler (vert)' : 'État hebdomadaire'}
              </p>
              <div className="grid grid-cols-5 gap-2.5">
                {Array.from({ length: TOTAL_SEMAINES }, (_, i) => i + 1).map(s => {
                  const paid = semaines.includes(s);
                  const busy = weekLoading === s;
                  const blocked = capAtteint && !paid;
                  return (
                    <button
                      key={s}
                      onClick={() => handleWeekClick(s)}
                      disabled={busy || !isAdmin || blocked}
                      title={paid ? `Semaine ${s} payée — cliquer pour annuler` : blocked ? 'Plafond atteint' : `Cliquer pour payer semaine ${s} (1 TND)`}
                      className={`
                        flex flex-col items-center justify-center h-16 rounded-xl border-2 font-bold text-sm
                        transition-all duration-150 select-none group relative
                        ${paid ? 'bg-emerald-50 border-emerald-400 text-emerald-700 hover:bg-red-50 hover:border-red-400 hover:text-red-600'
                          : blocked ? 'bg-gray-50 border-gray-200 text-gray-300 cursor-not-allowed opacity-50'
                          : isAdmin ? 'bg-white border-gray-200 text-gray-400 hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-600 hover:scale-105 cursor-pointer'
                          : 'bg-gray-50 border-gray-200 text-gray-300 cursor-default'}
                        ${busy ? 'opacity-50 scale-95' : ''}
                      `}
                    >
                      {busy ? (
                        <div className="animate-spin w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full" />
                      ) : paid ? (
                        <>
                          <svg className="w-4 h-4 text-emerald-500 group-hover:hidden mb-0.5" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                          <svg className="w-4 h-4 text-red-500 hidden group-hover:block mb-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                          <span className="text-xs font-semibold group-hover:hidden">S{s}</span>
                          <span className="text-xs font-semibold hidden group-hover:block text-red-600">Retirer</span>
                        </>
                      ) : (
                        <>
                          <span className="text-sm font-bold">S{s}</span>
                          <span className="text-xs opacity-60">1 TND</span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-4 mt-3 text-xs text-gray-400">
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded bg-emerald-400 inline-block"></span> Payée
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded border-2 border-gray-300 inline-block"></span> Non payée
                </span>
                <span className="ml-auto font-semibold text-gray-500">
                  {semaines.filter(s => s >= 1 && s <= TOTAL_SEMAINES).length}/{TOTAL_SEMAINES} sem.
                </span>
              </div>
            </div>
          )}

          {/* ── Semester form ── */}
          {periode === 'semestre' && (
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Semestre</label>
                <div className="grid grid-cols-2 gap-3">
                  {[1, 2].map(s => {
                    const alreadyPaid = semestres.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => !alreadyPaid && setSemestre(s)}
                        disabled={alreadyPaid}
                        className={`py-3 rounded-xl border-2 text-sm font-semibold transition-all ${
                          alreadyPaid ? 'bg-emerald-50 border-emerald-300 text-emerald-600 cursor-not-allowed'
                            : semestre === s ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                            : 'border-gray-200 text-gray-600 hover:border-gray-300'
                        }`}
                      >
                        {alreadyPaid ? '✓ ' : ''}Semestre {s}
                        {alreadyPaid && <span className="block text-xs font-normal opacity-70">Déjà payé</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={onClose} className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50">
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitLoading || capAtteint || (totalPaid + 10 > CAP_ANNUEL) || semestres.includes(semestre)}
                  className="flex-1 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  {submitLoading ? 'Enregistrement...' : `Payer 10 TND (S${semestre})`}
                </button>
              </div>
              {(totalPaid + 10 > CAP_ANNUEL) && !capAtteint && (
                <p className="text-xs text-amber-600 font-medium text-center">
                  Reste {remaining.toFixed(2)} TND — insuffisant pour un semestre (10 TND)
                </p>
              )}
            </form>
          )}

          {/* ── Annual form ── */}
          {periode === 'annee' && (
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {anneePayee ? (
                <div className="flex flex-col items-center py-6 text-center text-emerald-600">
                  <svg className="w-12 h-12 mb-2" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  <p className="font-bold text-lg">Année complète payée</p>
                  <p className="text-sm text-gray-400 mt-1">20 TND enregistrés pour {annee}</p>
                </div>
              ) : (
                <>
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
                    <p className="font-semibold mb-1">Cotisation annuelle — 20 TND</p>
                    <p className="text-xs opacity-80">Couvre les deux semestres de l'année {annee}</p>
                  </div>
                  <div className="flex gap-3">
                    <button type="button" onClick={onClose} className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50">
                      Annuler
                    </button>
                    <button
                      type="submit"
                      disabled={submitLoading || capAtteint}
                      className="flex-1 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      {submitLoading ? 'Enregistrement...' : 'Payer 20 TND (Année)'}
                    </button>
                  </div>
                </>
              )}
            </form>
          )}

          {/* ── Registered payments list inside modal ── */}
          {cotisationsList.length > 0 && (
            <div className="px-5 pb-5 pt-2 border-t border-gray-100">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                Paiements enregistrés ({cotisationsList.length}) — Cliquer 🗑️ pour annuler un montant
              </p>
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {cotisationsList.map(c => {
                  const desc = c.periode === 'annee' ? 'Année complète' : c.periode === 'semestre' ? `Semestre ${c.semestre}` : `Semaine ${c.semaine}`;
                  return (
                    <div key={c.id} className="flex items-center justify-between p-2.5 rounded-xl border border-gray-100 bg-gray-50 hover:bg-white text-xs transition-colors">
                      <div>
                        <span className="font-bold text-gray-700">{desc}</span>
                        <span className="ml-2 font-semibold text-emerald-600">+{parseFloat(c.montant).toFixed(2)} TND</span>
                      </div>
                      {isAdmin && (
                        <button
                          onClick={() => promptDeleteCotisation(c.id, `${desc} (${c.montant} TND)`)}
                          className="text-red-400 hover:text-red-600 p-1 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1 text-xs font-medium"
                          title="Supprimer ce paiement"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          Retirer
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t border-gray-100 flex-shrink-0">
          <button onClick={onClose} className="w-full px-4 py-2 border border-gray-200 text-gray-600 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors">
            Fermer
          </button>
        </div>
      </div>

      {confirmDelete && (
        <ConfirmDeleteModal
          title="Annuler ce paiement ?"
          message={`Voulez-vous vraiment supprimer le paiement "${confirmDelete.desc}" ? Le montant sera déduit du total.`}
          onConfirm={handleConfirmDeleteCotisation}
          onCancel={() => setConfirmDelete(null)}
          loading={deleteLoading}
        />
      )}
    </div>
  );
}

function StatCard({ label, value, sub, color, icon }) {
  const colors = {
    indigo: 'from-indigo-500 to-indigo-600',
    emerald: 'from-emerald-500 to-emerald-600',
    amber: 'from-amber-500 to-amber-600',
    purple: 'from-purple-500 to-purple-600',
  };
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex items-center space-x-4">
      <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${colors[color]} flex items-center justify-center text-white text-xl shadow-sm flex-shrink-0`}>
        {icon}
      </div>
      <div>
        <p className="text-sm text-gray-500 font-medium">{label}</p>
        <p className="text-2xl font-bold text-gray-800">{value}</p>
        {sub && <p className="text-xs text-gray-400">{sub}</p>}
      </div>
    </div>
  );
}

// ─── Modal: Ajouter / Modifier Membre ────────────────────────────────────────

function MemberModal({ mode, membre, onClose, onSaved }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    nom: membre?.nom || '',
    prenom: membre?.prenom || '',
    niveau_etude: membre?.niveau_etude || '',
    statut: membre?.statut || 'actif',
  });

  const saveMutation = useMutation({
    mutationFn: (data) => mode === 'add' ? createMembre(data) : updateMembre({ id: membre.id, ...data }),
    onSuccess: () => {
      toast.success(mode === 'add' ? 'Membre ajouté avec succès' : 'Membre mis à jour');
      queryClient.invalidateQueries({ queryKey: ['membres'] });
      if (onSaved) onSaved();
      onClose();
    },
    onError: (err) => {
      toast.error(err.message || 'Erreur lors de l\'opération');
    }
  });

  const loading = saveMutation.isPending;
  const niveaux = ['Licence 1', 'Licence 2', 'Licence 3', 'Master 1', 'Master 2', 'Doctorat', 'Ingénieur', 'Autre'];

  const handleSubmit = (e) => {
    e.preventDefault();
    if (loading) return;
    saveMutation.mutate(form);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-800">
            {mode === 'add' ? 'Ajouter un Membre' : 'Modifier le Membre'}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nom *</label>
              <input
                type="text"
                value={form.nom}
                onChange={e => setForm({ ...form, nom: e.target.value })}
                required
                placeholder="Ben Ali"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Prénom *</label>
              <input
                type="text"
                value={form.prenom}
                onChange={e => setForm({ ...form, prenom: e.target.value })}
                required
                placeholder="Ahmed"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Niveau d'étude *</label>
            <select
              value={form.niveau_etude}
              onChange={e => setForm({ ...form, niveau_etude: e.target.value })}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            >
              <option value="">-- Sélectionner --</option>
              {niveaux.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Statut</label>
            <select
              value={form.statut}
              onChange={e => setForm({ ...form, statut: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            >
              <option value="actif">Actif</option>
              <option value="inactif">Inactif</option>
              <option value="suspendu">Suspendu</option>
            </select>
          </div>
          <div className="flex space-x-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50"
            >
              {loading ? 'Enregistrement...' : mode === 'add' ? 'Ajouter' : 'Mettre à jour'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Modal: Historique des Paiements ────────────────────────────────────────

function HistoriqueModal({ membre, annee, onClose, onDeleted, isAdmin }) {
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { data: cotisations = [], isLoading: loading } = useQuery({
    queryKey: ['cotisations', { membre_id: membre.id, annee }],
    queryFn: () => fetchCotisations({ membre_id: membre.id, annee }),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCotisation,
    onSuccess: () => {
      toast.success('Paiement supprimé');
      queryClient.invalidateQueries({ queryKey: ['cotisations'] });
      queryClient.invalidateQueries({ queryKey: ['membres'] });
      setDeleteTarget(null);
      if (onDeleted) onDeleted();
    },
    onError: (err) => {
      toast.error(err.message || 'Erreur lors de la suppression');
    }
  });

  const deleteLoading = deleteMutation.isPending;

  const confirmDelete = () => {
    if (!deleteTarget || deleteLoading) return;
    deleteMutation.mutate(deleteTarget.id);
  };

  const periodeLabel = (c) => {
    if (c.periode === 'annee') return 'Année complète';
    if (c.periode === 'semestre') return `Semestre ${c.semestre}`;
    if (c.periode === 'semaine') return `Semaine ${c.semaine}`;
    return c.periode;
  };

  const periodeColors = {
    annee: 'bg-emerald-100 text-emerald-800',
    semestre: 'bg-blue-100 text-blue-800',
    semaine: 'bg-amber-100 text-amber-800',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <div>
            <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
              <HiOutlineClipboardList className="w-5 h-5 text-indigo-600" />
              <span>Historique des Paiements</span>
            </h2>
            <p className="text-sm text-gray-500">{membre.prenom} {membre.nom} — {annee}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
            </div>
          ) : cotisations.length === 0 ? (
            <div className="text-center py-10 text-gray-400">
              <HiOutlineInbox className="w-10 h-10 mx-auto text-gray-300" />
              <p className="mt-3 text-sm">Aucun paiement enregistré pour cette année.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {cotisations.map(c => {
                const label = periodeLabel(c);
                return (
                  <div key={c.id} className="flex items-center justify-between p-3 rounded-xl border border-gray-100 bg-gray-50 hover:bg-white transition-colors">
                    <div className="flex items-center space-x-3">
                      <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${periodeColors[c.periode] || 'bg-gray-100 text-gray-700'}`}>
                        {label}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-gray-800">{parseFloat(c.montant).toFixed(2)} TND</p>
                        <p className="text-xs text-gray-400">
                          {new Date(c.date_paiement).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </p>
                      </div>
                    </div>
                    {isAdmin && (
                      <button
                        onClick={() => setDeleteTarget({ id: c.id, desc: `${label} (${c.montant} TND)` })}
                        className="text-red-400 hover:text-red-600 transition-colors p-1"
                        title="Supprimer"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-gray-100">
          {cotisations.length > 0 && (
            <div className="flex justify-between text-sm font-semibold text-gray-700 mb-3">
              <span>Total payé :</span>
              <span className="text-emerald-600">
                {cotisations.reduce((sum, c) => sum + parseFloat(c.montant), 0).toFixed(2)} TND
              </span>
            </div>
          )}
          <button
            onClick={onClose}
            className="w-full px-4 py-2 border border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
          >
            Fermer
          </button>
        </div>
      </div>

      {deleteTarget && (
        <ConfirmDeleteModal
          isOpen={!!deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
          title="Supprimer ce paiement ?"
          message={`Voulez-vous vraiment supprimer "${deleteTarget.desc}" ?`}
          loading={deleteLoading}
        />
      )}
    </div>
  );
}

// ─── Main Cotisations Page ───────────────────────────────────────────────────

const Cotisations = () => {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(() => {
    const userData = localStorage.getItem('user');
    return userData ? JSON.parse(userData) : null;
  });
  const [annee, setAnnee] = useState(currentYear);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('tous');

  const [memberModal, setMemberModal] = useState(null);
  const [paiementModal, setPaiementModal] = useState(null);
  const [historiqueModal, setHistoriqueModal] = useState(null);
  const [semainesModal, setSemainesModal] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const { data: membres = [], isLoading: loading } = useQuery({
    queryKey: ['membres', { annee }],
    queryFn: () => fetchMembres({ annee }),
  });

  const deleteMembreMutation = useMutation({
    mutationFn: (id) => deleteMembre(id),
    onSuccess: (_, id) => {
      const target = deleteConfirm;
      toast.success(target ? `${target.prenom} ${target.nom} supprimé` : 'Membre supprimé');
      queryClient.invalidateQueries({ queryKey: ['membres'] });
      setDeleteConfirm(null);
    },
    onError: (err) => {
      toast.error(err.message || 'Erreur lors de la suppression');
    }
  });

  const handleDeleteMembre = (membre) => {
    deleteMembreMutation.mutate(membre.id);
  };

  if (!user) return <Navigate to="/login" replace />;

  const isAdmin = user.role === 'admin';

  // Filter members
  const filteredMembres = membres.filter(m => {
    const matchSearch = search === '' ||
      `${m.nom} ${m.prenom} ${m.niveau_etude}`.toLowerCase().includes(search.toLowerCase());

    const status = m.paiement?.status || 'non_paye';
    const matchFilter =
      filterStatus === 'tous' ||
      (filterStatus === 'paye' && (status === 'annee' || status === 'annee_via_semestres')) ||
      (filterStatus === 'partiel' && (status === 'partiel_semestre' || status === 'partiel_semaine')) ||
      (filterStatus === 'non_paye' && status === 'non_paye');

    return matchSearch && matchFilter;
  });

  // Stats
  const totalMembres = membres.length;
  const membresPaye = membres.filter(m => {
    const s = m.paiement?.status;
    return s === 'annee' || s === 'annee_via_semestres';
  }).length;
  const membresPartiel = membres.filter(m => {
    const s = m.paiement?.status;
    return s === 'partiel_semestre' || s === 'partiel_semaine';
  }).length;
  const membresNonPaye = membres.filter(m => !m.paiement?.status || m.paiement.status === 'non_paye').length;
  const totalCollecte = membres.reduce((sum, m) => sum + (m.paiement?.total_paid || 0), 0);

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar user={user} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Cotisations</h1>
          </div>
          <div className="flex items-center gap-3">
            {/* Year selector */}
            <select
              value={annee}
              onChange={e => setAnnee(parseInt(e.target.value))}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {[currentYear - 1, currentYear, currentYear + 1].map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            {isAdmin && (
              <button
                onClick={() => setMemberModal({ mode: 'add' })}
                className="flex items-center space-x-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 transition-colors shadow-sm"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                <span>Nouveau Membre</span>
              </button>
            )}
          </div>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard label="Total Membres" value={totalMembres} icon={<HiOutlineUserGroup className="w-6 h-6" />} color="indigo" />
          <StatCard label="À Jour" value={membresPaye} sub="Année complète" icon={<HiOutlineCheckCircle className="w-6 h-6" />} color="emerald" />
          <StatCard label="En Attente" value={membresNonPaye} sub="Aucun paiement" icon={<HiOutlineClock className="w-6 h-6" />} color="amber" />
          <StatCard label="Total Collecté" value={`${totalCollecte.toFixed(2)} TND`} icon={<HiOutlineCash className="w-6 h-6" />} color="purple" />
        </div>

        {/* Filter + Search Bar */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 mb-6 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Rechercher par nom, prénom ou niveau..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            {[
              { key: 'tous', label: 'Tous', count: totalMembres },
              { key: 'paye', label: 'Payés', count: membresPaye },
              { key: 'partiel', label: 'Partiel', count: membresPartiel },
              { key: 'non_paye', label: 'Non payés', count: membresNonPaye },
            ].map(f => (
              <button
                key={f.key}
                onClick={() => setFilterStatus(f.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  filterStatus === f.key
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {f.label} ({f.count})
              </button>
            ))}
          </div>
        </div>

        {/* Members Table */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex justify-center items-center py-16">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
            </div>
          ) : filteredMembres.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <span className="text-5xl">👤</span>
              <p className="mt-4 text-base font-medium">Aucun membre trouvé</p>
              <p className="text-sm mt-1">
                {search || filterStatus !== 'tous'
                  ? 'Essayez de modifier votre recherche ou filtre'
                  : 'Ajoutez votre premier membre avec le bouton ci-dessus'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-3">#</th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-3">Membre</th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-3">Niveau</th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-3">Statut</th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-3">Cotisation {annee}</th>
                    <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-3">Total Payé</th>
                    <th className="text-center text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredMembres.map((m, index) => (
                    <tr key={m.id} className="hover:bg-gray-50 transition-colors group">
                      <td className="px-6 py-4 text-sm text-gray-400 font-mono">{index + 1}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center space-x-3">
                          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                            {m.prenom.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-gray-800">{m.prenom} {m.nom}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-xs font-medium text-gray-600 bg-gray-100 px-2.5 py-1 rounded-full">
                          {m.niveau_etude}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                          m.statut === 'actif' ? 'bg-green-100 text-green-700' :
                          m.statut === 'inactif' ? 'bg-gray-100 text-gray-600' :
                          'bg-orange-100 text-orange-700'
                        }`}>
                          {m.statut}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge paiement={m.paiement} />
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="text-sm font-bold text-gray-700">
                          {(m.paiement?.total_paid || 0).toFixed(2)} TND
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* View history */}
                          <button
                            onClick={() => setHistoriqueModal(m)}
                            title="Voir l'historique"
                            className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                            </svg>
                          </button>
                          {/* Semaines S1-S10 quick pay button */}
                          <button
                            onClick={() => setSemainesModal(m)}
                            title="Cotisations hebdomadaires (S1-S10)"
                            className="p-1.5 text-gray-400 hover:text-violet-600 hover:bg-violet-50 rounded-lg transition-all"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                          </button>
                          {/* Add payment (admin only) */}
                          {isAdmin && (
                            <button
                              onClick={() => setPaiementModal(m)}
                              title="Enregistrer un paiement"
                              className="p-1.5 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                              </svg>
                            </button>
                          )}
                          {/* Edit member (admin only) */}
                          {isAdmin && (
                            <button
                              onClick={() => setMemberModal({ mode: 'edit', membre: m })}
                              title="Modifier le membre"
                              className="p-1.5 text-gray-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-all"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </button>
                          )}
                          {/* Delete member (admin only) */}
                          {isAdmin && (
                            <button
                              onClick={() => setDeleteConfirm(m)}
                              title="Supprimer le membre"
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {/* Footer */}
          {filteredMembres.length > 0 && (
            <div className="px-6 py-3 border-t border-gray-100 bg-gray-50 flex items-center justify-between">
              <p className="text-xs text-gray-500">
                {filteredMembres.length} membre{filteredMembres.length > 1 ? 's' : ''} affiché{filteredMembres.length > 1 ? 's' : ''}
                {membres.length !== filteredMembres.length && ` sur ${membres.length}`}
              </p>
              <p className="text-xs font-semibold text-gray-700">
                Total collecté : <span className="text-emerald-600">{totalCollecte.toFixed(2)} TND</span>
              </p>
            </div>
          )}
        </div>

        {/* Legend */}
        <div className="mt-6 flex flex-wrap gap-3 text-xs text-gray-500 items-center">
          <span className="font-semibold text-gray-600">Tarifs :</span>
          <span className="bg-amber-50 border border-amber-200 text-amber-700 px-2 py-1 rounded-full font-medium inline-flex items-center gap-1"><HiOutlineClock className="w-3.5 h-3.5" /> Hebdo — 1 TND / semaine</span>
          <span className="bg-blue-50 border border-blue-200 text-blue-700 px-2 py-1 rounded-full font-medium inline-flex items-center gap-1"><HiOutlineCalendar className="w-3.5 h-3.5" /> Semestrielle — 10 TND / semestre</span>
          <span className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-2 py-1 rounded-full font-medium inline-flex items-center gap-1"><HiOutlineCalendar className="w-3.5 h-3.5" /> Annuelle — 20 TND / an</span>
        </div>
      </div>

      {/* ─── Modals ─── */}

      {memberModal && (
        <MemberModal
          mode={memberModal.mode}
          membre={memberModal.membre}
          onClose={() => setMemberModal(null)}
          onSaved={fetchMembres}
        />
      )}

      {paiementModal && (
        <PaiementModal
          membre={paiementModal}
          annee={annee}
          isAdmin={isAdmin}
          onClose={() => setPaiementModal(null)}
          onSaved={fetchMembres}
        />
      )}

      {historiqueModal && (
        <HistoriqueModal
          membre={historiqueModal}
          annee={annee}
          isAdmin={isAdmin}
          onClose={() => setHistoriqueModal(null)}
          onDeleted={fetchMembres}
        />
      )}

      {/* Delete confirm dialog */}
      <ConfirmDeleteModal
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => handleDeleteMembre(deleteConfirm)}
        title="Supprimer ce membre ?"
        message="Voulez-vous vraiment supprimer ce membre ? Tous ses paiements enregistrés seront également supprimés."
        itemName={deleteConfirm ? `${deleteConfirm.prenom} ${deleteConfirm.nom}` : ''}
      />
    </div>
  );
};

export default Cotisations;
