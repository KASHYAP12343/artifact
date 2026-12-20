/**
 * BidsPage — Production Supabase Integration
 * List of bid-mode IPOs.
 */

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { FileText, Plus, Calendar, TrendingUp, X, Clock, Loader2, Trash2 } from 'lucide-react';
import { cn } from '../lib/utils';
import {
  formatINR,
  formatDate,
  calculateFY,
  calculateDefaultClosingDate,
  calculateDefaultListingDate,
} from '../lib/utils';
import { useAppStore } from '../store/useAppStore';
import { fetchBidIpos, createBidIpo, deleteBidIpo } from '../lib/bidQueries';
import { CustomDatePicker } from '../components/ui/CustomDatePicker';
import type { IpoWithTotals } from '../types';

// Helper for compact dates on cards
const formatDateShort = (d: string | null | undefined) => {
  if (!d) return '—';
  try {
    const parsed = new Date(d);
    if (isNaN(parsed.getTime())) return '—';
    return parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  } catch {
    return '—';
  }
};

// ─── New IPO modal ────────────────────────────────────────────────────────────

function NewIPOModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (newIpoId: string) => void;
}) {
  const [name, setName]               = useState('');
  const [ipoType, setIpoType]         = useState<'Mainboard' | 'SME'>('Mainboard');
  const [openingDate, setOpeningDate] = useState('');
  const [closingDate, setClosingDate] = useState('');
  const [listingDate, setListingDate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const orig = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = orig;
    };
  }, []);

  // Auto-calculate 3rd working day closing date (skipping Saturday & Sunday)
  const handleOpeningDateChange = (newOpening: string) => {
    setOpeningDate(newOpening);
    if (newOpening) {
      const defaultClosing = calculateDefaultClosingDate(newOpening);
      setClosingDate(defaultClosing);
      const defaultListing = calculateDefaultListingDate(defaultClosing);
      setListingDate(defaultListing);
    }
  };

  const handleClosingDateChange = (newClosing: string) => {
    setClosingDate(newClosing);
    if (newClosing && (!listingDate || listingDate <= newClosing)) {
      setListingDate(calculateDefaultListingDate(newClosing));
    }
  };

  const handleCreate = async () => {
    if (!name.trim() || !openingDate) return;
    setIsSubmitting(true);

    try {
      const fyDate = listingDate || openingDate;
      const fy = fyDate ? calculateFY(new Date(fyDate)) : 'FY27';

      const created = await createBidIpo({
        name: name.trim(),
        ipo_type: ipoType,
        ipo_date: openingDate,
        closing_date: closingDate || null,
        listing_date: listingDate || null,
        fy,
      });

      if (!created || !created.id) {
        throw new Error('IPO was created but ID was not returned.');
      }

      useAppStore
        .getState()
        .addToast(`IPO "${name.trim()}" created successfully`, 'success');
      onCreated(created.id);
      onClose();
    } catch (err: any) {
      useAppStore.getState().addToast(err.message || 'Failed to create IPO', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center sm:p-4 bg-black/40 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="bg-surface w-full sm:max-w-lg flex flex-col rounded-t-2xl sm:rounded-2xl shadow-2xl border border-border max-h-[90dvh]"
        style={{ backgroundColor: 'var(--surface)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4 shrink-0">
          <div>
            <h2 className="text-base font-semibold text-text">New Bid-Mode IPO</h2>
            <p className="text-xs text-text-dim mt-0.5">
              Set IPO details and duration before configuring accounts and bids.
            </p>
          </div>
          <button onClick={onClose} className="text-text-dim hover:text-text p-1 rounded-lg">
            <X size={18} />
          </button>
        </div>

        {/* Body — scrollable */}
        <div className="flex flex-col gap-4 flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-4">
          {/* IPO Name */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-text">IPO Name</label>
            <input
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-base text-text text-sm focus:outline-none focus:ring-2 focus:ring-gold/40"
              placeholder="e.g. Acme Technologies Ltd"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>

          {/* Type Toggle */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-text">IPO Type</label>
            <div className="grid grid-cols-2 gap-2">
              {(['Mainboard', 'SME'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setIpoType(t)}
                  className={cn(
                    'py-2 px-3 rounded-xl border text-xs font-semibold transition',
                    ipoType === t
                      ? 'bg-gold text-surface border-gold shadow-sm'
                      : 'border-border text-text-dim hover:bg-base hover:text-text',
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Dates: Opening Date, Closing Date, Listing Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <CustomDatePicker
              label="Opening Date"
              value={openingDate}
              onChange={handleOpeningDateChange}
              id="opening-date"
            />
            <CustomDatePicker
              label="Closing Date"
              value={closingDate}
              onChange={handleClosingDateChange}
              id="closing-date"
              align="right"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <CustomDatePicker
              label="Listing Date"
              value={listingDate}
              onChange={setListingDate}
              id="listing-date"
            />
          </div>
        </div>

        {/* Footer — always visible, safe-area aware */}
        <div
          className="flex gap-2 justify-end px-6 pt-4 border-t border-border shrink-0"
          style={{
            backgroundColor: 'var(--surface)',
            paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
          }}
        >
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm text-text-dim hover:bg-base transition"
          >
            Cancel
          </button>
          <button
            disabled={!name.trim() || !openingDate || isSubmitting}
            onClick={handleCreate}
            className="px-5 py-2 rounded-xl text-sm bg-gold text-surface font-semibold disabled:opacity-40 hover:opacity-90 transition flex items-center gap-1.5 shadow-sm"
          >
            {isSubmitting && <Loader2 size={13} className="animate-spin" />}
            Create IPO
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ─── IPO Card ────────────────────────────────────────────────────────────────

function IPOCard({ ipo, onDelete }: { ipo: IpoWithTotals; onDelete: () => void }) {
  const navigate       = useNavigate();
  const profitsVisible = useAppStore((s) => s.profitsVisible);
  const isListed       = !!ipo.listing_date;
  const pnlClass       = ipo.total_profit >= 0 ? 'text-profit' : 'text-loss';

  // Compute allotted vs pending counts
  const totalAllotted = ipo.retail_alloted + ipo.bhni_alloted + ipo.shni_alloted;
  const catCount = (ipo.retail_alloted > 0 ? 1 : 0) + (ipo.shni_alloted > 0 ? 1 : 0) + (ipo.bhni_alloted > 0 ? 1 : 0);

  return (
    <div className="bg-surface border border-border rounded-2xl p-5 shadow-sm flex flex-col gap-4 h-full min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-text truncate">{ipo.name}</h3>
            <span
              className={cn(
                'shrink-0 text-[10px] px-2 py-0.5 rounded-full font-semibold border',
                ipo.ipo_type === 'SME'
                  ? 'bg-gold/10 text-gold-dark border-gold/20'
                  : 'bg-blue-500/10 text-blue-600 border-blue-500/20 dark:text-blue-400',
              )}
            >
              {ipo.ipo_type}
            </span>
            {isListed ? (
              <span className="shrink-0 text-[10px] px-2 py-0.5 rounded-full font-semibold bg-profit/10 text-profit border border-profit/20">
                Listed
              </span>
            ) : (
              <span className="shrink-0 text-[10px] px-2 py-0.5 rounded-full font-semibold bg-text-dim/10 text-text-dim border border-border">
                Awaiting listing
              </span>
            )}
          </div>

          {/* Two Timelines Display (Compact, single-line date format) */}
          <div className="flex flex-col gap-1.5 mt-2 text-xs text-text-dim whitespace-nowrap">
            <span className="flex items-center gap-1.5">
              <Clock size={12} className="text-gold shrink-0" />
              <span>
                Bidding: <strong className="text-text font-medium">{formatDateShort(ipo.ipo_date)}</strong>
                {ipo.closing_date && (
                  <>
                    {' '}–{' '}
                    <strong className="text-text font-medium">{formatDateShort(ipo.closing_date)}</strong>
                  </>
                )}
              </span>
            </span>
            <span className="flex items-center gap-1.5">
              <Calendar size={12} className="text-text-dim shrink-0" />
              <span>
                Listing:{' '}
                {isListed ? (
                  <strong className="text-text font-medium">{formatDate(ipo.listing_date!)}</strong>
                ) : (
                  <span className="italic">To be announced</span>
                )}
              </span>
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2 shrink-0">
          {isListed && (
            <div className="text-right">
              <p className="text-xs text-text-dim">Total P&amp;L</p>
              <p className={cn('font-bold text-base font-mono', pnlClass)}>
                {profitsVisible
                  ? (ipo.total_profit >= 0 ? '+' : '') + formatINR(ipo.total_profit)
                  : '₹******'}
              </p>
            </div>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            title="Delete IPO"
            className="p-1.5 rounded-lg text-text-dim hover:text-loss hover:bg-loss/10 transition"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {/* Stats rows (Fixed Grid) */}
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col items-center px-2 py-2 rounded-xl bg-base border border-border min-w-0">
            <span className="text-[10px] text-text-dim">Total Allotted</span>
            <span className="font-semibold text-profit text-xs font-mono">{totalAllotted}</span>
          </div>
          <div className="flex flex-col items-center px-2 py-2 rounded-xl bg-base border border-border min-w-0">
            <span className="text-[10px] text-text-dim">Total Profit</span>
            <span className={cn('font-semibold text-xs font-mono', ipo.total_profit >= 0 ? 'text-profit' : 'text-loss')}>
              {profitsVisible ? formatINR(ipo.total_profit) : '₹******'}
            </span>
          </div>
        </div>

        {isListed && catCount > 0 && (
          <div
            className={cn(
              'grid gap-2',
              catCount === 3 ? 'grid-cols-3' : catCount === 2 ? 'grid-cols-2' : 'grid-cols-1',
            )}
          >
            {ipo.retail_alloted > 0 && (
              <div className="flex flex-col items-center px-2 py-2 rounded-xl bg-base border border-border min-w-0">
                <span className="text-[10px] text-text-dim">Retail P&amp;L</span>
                <span
                  className={cn(
                    'font-semibold text-xs font-mono',
                    ipo.retail_profit >= 0 ? 'text-profit' : 'text-loss',
                  )}
                >
                  {profitsVisible ? formatINR(ipo.retail_profit) : '₹******'}
                </span>
              </div>
            )}
            {ipo.shni_alloted > 0 && (
              <div className="flex flex-col items-center px-2 py-2 rounded-xl bg-base border border-border min-w-0">
                <span className="text-[10px] text-text-dim">SHNI P&amp;L</span>
                <span
                  className={cn(
                    'font-semibold text-xs font-mono',
                    ipo.shni_profit >= 0 ? 'text-profit' : 'text-loss',
                  )}
                >
                  {profitsVisible ? formatINR(ipo.shni_profit) : '₹******'}
                </span>
              </div>
            )}
            {ipo.bhni_alloted > 0 && (
              <div className="flex flex-col items-center px-2 py-2 rounded-xl bg-base border border-border min-w-0">
                <span className="text-[10px] text-text-dim">BHNI P&amp;L</span>
                <span
                  className={cn(
                    'font-semibold text-xs font-mono',
                    ipo.bhni_profit >= 0 ? 'text-profit' : 'text-loss',
                  )}
                >
                  {profitsVisible ? formatINR(ipo.bhni_profit) : '₹******'}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Button pinned to bottom */}
      <button
        onClick={() => navigate(`/bids/${ipo.id}`)}
        className="w-full mt-auto h-10 rounded-xl border border-border text-sm font-semibold text-text hover:bg-base hover:border-gold/40 transition flex items-center justify-center gap-2"
      >
        <TrendingUp size={15} /> Open Bid Sheet
      </button>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function BidsPage() {
  const [showNew, setShowNew] = useState(false);
  const [ipos, setIpos] = useState<IpoWithTotals[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deletingIpo, setDeletingIpo] = useState<IpoWithTotals | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const navigate = useNavigate();

  const loadIpos = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await fetchBidIpos();
      setIpos(data);
    } catch (err: any) {
      console.error(err);
      useAppStore.getState().addToast(err.message || 'Failed to load bid-mode IPOs', 'error');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadIpos();
  }, [loadIpos]);

  const handleDeleteIpo = async () => {
    if (!deletingIpo) return;
    setIsDeleting(true);
    try {
      await deleteBidIpo(deletingIpo.id);
      useAppStore.getState().addToast(`IPO "${deletingIpo.name}" deleted successfully`, 'success');
      setDeletingIpo(null);
      loadIpos();
    } catch (err: any) {
      useAppStore.getState().addToast(err.message || 'Failed to delete IPO', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto w-full">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <FileText size={20} className="text-gold" />
            <h1 className="text-xl font-serif font-bold text-text">Bids</h1>
          </div>
          <p className="text-sm text-text-dim">
            Bid-mode IPOs — track accounts, allotments, and P&amp;L.
          </p>
        </div>
        <button
          onClick={() => setShowNew(true)}
          className="shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold text-surface text-sm font-semibold hover:opacity-90 transition shadow-sm"
        >
          <Plus size={15} /> New IPO
        </button>
      </div>

      {isLoading ? (
        <div className="text-center py-20 text-text-dim">
          <Loader2 size={32} className="animate-spin mx-auto mb-3 text-gold" />
          <p className="text-sm">Loading bid-mode IPOs...</p>
        </div>
      ) : ipos.length === 0 ? (
        <div className="text-center py-20 text-text-dim border border-border rounded-2xl bg-surface/40 p-8">
          <FileText size={40} className="mx-auto mb-3 opacity-30 text-gold" />
          <p className="text-sm font-medium text-text">No bid-mode IPOs yet.</p>
          <p className="text-xs mt-1 text-text-dim">Click "New IPO" to create your first bid-tracked IPO.</p>
        </div>
      ) : (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
          {ipos.map((ipo) => (
            <IPOCard
              key={ipo.id}
              ipo={ipo}
              onDelete={() => setDeletingIpo(ipo)}
            />
          ))}
        </div>
      )}

      {showNew && (
        <NewIPOModal
          onClose={() => setShowNew(false)}
          onCreated={(newId) => {
            loadIpos();
            navigate(`/bids/${newId}`);
          }}
        />
      )}

      {deletingIpo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overflow-hidden"
          onClick={(e) => { if (e.target === e.currentTarget) setDeletingIpo(null); }}
        >
          <div className="bg-surface rounded-2xl shadow-xl border border-border w-full max-w-sm p-6 flex flex-col gap-4">
            <h2 className="text-base font-semibold text-text">Delete Bid IPO?</h2>
            <p className="text-sm text-text-dim">
              Permanently delete <strong className="text-loss">"{deletingIpo.name}"</strong> and all of its associated bids? This action cannot be undone.
            </p>
            <div className="flex gap-2 justify-end pt-1">
              <button
                onClick={() => setDeletingIpo(null)}
                className="px-4 py-2 rounded-xl text-sm text-text-dim hover:bg-base transition"
              >
                Cancel
              </button>
              <button
                disabled={isDeleting}
                onClick={handleDeleteIpo}
                className="px-5 py-2 rounded-xl text-sm bg-loss text-white font-semibold hover:opacity-90 transition flex items-center gap-1.5 shadow-sm"
              >
                {isDeleting && <Loader2 size={13} className="animate-spin" />}
                Delete IPO
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
