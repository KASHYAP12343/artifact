import { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { CustomSelect } from '../ui/CustomSelect';
import { calculateFY, formatINR, cn } from '../../lib/utils';
import { useIPOs } from '../../hooks/useIPOs';
import { usePersons } from '../../hooks/usePersons';
import { useAppStore } from '../../store/useAppStore';
import { CustomDatePicker } from '../ui/CustomDatePicker';
import { Trash2, Plus } from 'lucide-react';
import { ipoQueries } from '../../lib/ipoQueries';
import type { IpoWithTotals } from '../../types';

interface AddIPOModalProps {
  isOpen: boolean;
  onClose: () => void;
  editIpo?: IpoWithTotals | null; // IPO to pre-fill for edit mode
}

interface FormAllotmentRow {
  person_id: string;
  category: 'RETAIL' | 'BHNI' | 'SHNI';
  allotted: number | '';
  profit: number | '';
}

const CATEGORIES = [
  { value: 'RETAIL' as const, label: 'Retail' },
  { value: 'SHNI' as const, label: 'SHNI' },
  { value: 'BHNI' as const, label: 'BHNI' },
];

export function AddIPOModal({ isOpen, onClose, editIpo }: AddIPOModalProps) {
  const { createIPO, updateIPO } = useIPOs();
  const { persons } = usePersons();
  const profitsVisible = useAppStore((state) => state.profitsVisible);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingRows, setIsLoadingRows] = useState(false);

  // Form fields
  const [ipoName, setIpoName] = useState('');
  const [listingDate, setListingDate] = useState('');
  const [ipoType, setIpoType] = useState<'Mainboard' | 'SME'>('Mainboard');

  // Helper to generate a default allotment row (defaults to first personal account, not 3rd Party)
  const createDefaultRow = (): FormAllotmentRow => {
    const defaultPerson = persons.find(p => !p.is_third_party) || persons[0];
    return {
      person_id: defaultPerson?.id || '',
      category: 'RETAIL',
      allotted: '',
      profit: '',
    };
  };

  // Breakdown rows — initialized with exactly one default row for Add IPO
  const [allotmentRows, setAllotmentRows] = useState<FormAllotmentRow[]>([]);

  // Category totals (auto-calculated from rows)
  const [retailAlloted, setRetailAlloted] = useState(0);
  const [retailProfit, setRetailProfit] = useState(0);
  const [bhniAlloted, setBhniAlloted] = useState(0);
  const [bhniProfit, setBhniProfit] = useState(0);
  const [shniAlloted, setShniAlloted] = useState(0);
  const [shniProfit, setShniProfit] = useState(0);

  // Auto-load editIpo or reset with 1 default row when modal opens
  useEffect(() => {
    if (isOpen) {
      if (editIpo) {
        handleSelectIpo(editIpo);
      } else {
        handleReset();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editIpo]);

  // Ensure default row has personal account resolved once persons load
  useEffect(() => {
    if (!editIpo && allotmentRows.length > 0 && persons.length > 0) {
      const defaultPerson = persons.find(p => !p.is_third_party) || persons[0];
      if (defaultPerson && allotmentRows.some(r => !r.person_id)) {
        setAllotmentRows(prev =>
          prev.map(r => (!r.person_id ? { ...r, person_id: defaultPerson.id } : r))
        );
      }
    }
  }, [persons, editIpo]);

  // Sync category sums whenever allotment rows or ipoType changes
  useEffect(() => {
    let rAll = 0, rProf = 0, bAll = 0, bProf = 0, sAll = 0, sProf = 0;

    allotmentRows.forEach((row) => {
      const cat = ipoType === 'SME' ? 'RETAIL' : row.category;
      const profit = Number(row.profit) || 0;
      const allotted = Number(row.allotted) || 0;

      if (cat === 'RETAIL') {
        rAll += allotted;
        rProf += profit;
      } else if (cat === 'BHNI') {
        bAll += allotted;
        bProf += profit;
      } else if (cat === 'SHNI') {
        sAll += allotted;
        sProf += profit;
      }
    });

    setRetailAlloted(rAll);
    setRetailProfit(rProf);
    setBhniAlloted(bAll);
    setBhniProfit(bProf);
    setShniAlloted(sAll);
    setShniProfit(sProf);
  }, [allotmentRows, ipoType]);

  const handleSelectIpo = async (ipo: IpoWithTotals) => {
    setIpoName(ipo.name);
    setListingDate(ipo.listing_date || ipo.ipo_date || '');
    setIpoType(ipo.ipo_type);

    setIsLoadingRows(true);
    try {
      const dbRows = await ipoQueries.getIpoAllotments(ipo.id);
      setAllotmentRows(dbRows.map(r => ({
        person_id: r.person_id,
        category: r.category,
        allotted: r.allotted,
        profit: r.profit
      })));
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingRows(false);
    }
  };

  const fy = listingDate ? calculateFY(new Date(listingDate)) : '';

  const handleAddRow = () => {
    setAllotmentRows(prev => [...prev, createDefaultRow()]);
  };

  const handleRemoveRow = (index: number) => {
    setAllotmentRows(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleRowChange = (index: number, fields: Partial<FormAllotmentRow>) => {
    setAllotmentRows(prev =>
      prev.map((row, idx) => (idx === index ? { ...row, ...fields } : row))
    );
  };

  const validRows = allotmentRows.filter(row => row.allotted !== '' && row.profit !== '');
  const hasInvalidPartialRows = allotmentRows.some(row => 
    (row.allotted !== '' && row.profit === '') || (row.allotted === '' && row.profit !== '')
  );
  const hasValidAllotments = validRows.length > 0 && !hasInvalidPartialRows;
  const isFormValid = ipoName.trim().length > 0 && listingDate.length > 0 && hasValidAllotments;

  const handleSubmit = async () => {
    if (!isFormValid || validRows.length === 0) return;

    setIsSubmitting(true);
    let finalName = ipoName
      .trim()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');

    const formattedRows = validRows.map(row => ({
      person_id: row.person_id,
      category: ipoType === 'SME' ? 'RETAIL' : row.category,
      allotted: Number(row.allotted) || 1,
      profit: Number(row.profit) || 0
    }));

    const ipoData = {
      name: finalName,
      ipo_date: listingDate,
      listing_date: listingDate,
      fy,
      ipo_type: ipoType,
    };

    let success = false;
    if (editIpo) {
      success = await updateIPO(editIpo.id, ipoData, formattedRows);
    } else {
      success = await createIPO(ipoData, formattedRows);
    }

    setIsSubmitting(false);
    if (success) { handleReset(); onClose(); }
  };

  const handleReset = () => {
    setIpoName('');
    setListingDate('');
    setIpoType('Mainboard');
    setAllotmentRows([createDefaultRow()]);
    setRetailAlloted(0);
    setRetailProfit(0);
    setBhniAlloted(0);
    setBhniProfit(0);
    setShniAlloted(0);
    setShniProfit(0);
  };
  
  const grandTotal = ipoType === 'SME'
    ? Number(retailProfit)
    : Number(retailProfit) + Number(bhniProfit) + Number(shniProfit);

  const accountOptions = persons.map(acc => ({
    value: acc.id,
    label: acc.name,
    color: acc.name === 'Kashyap' ? 'bg-emerald-500' :
           acc.name === 'Samit' ? 'bg-indigo-500' :
           acc.name === 'Ronak' ? 'bg-purple-500' :
           acc.name === 'Vansh' ? 'bg-pink-500' :
           acc.name === 'Samit HUF' ? 'bg-gold' : 'bg-amber-500'
  }));

  const categoryOptions = CATEGORIES.map(cat => ({
    value: cat.value,
    label: cat.label,
    color: cat.value === 'RETAIL' ? 'bg-gold' :
           cat.value === 'BHNI' ? 'bg-purple-500' : 'bg-amber-500'
  }));

  const getRowStyles = (row: FormAllotmentRow) => {
    if (ipoType === 'SME') {
      return { bg: 'bg-green-50/15 dark:bg-green-950/10', border: 'border-green-100/50 dark:border-green-900/20' };
    }
    switch (row.category) {
      case 'RETAIL':
        return { bg: 'bg-gold/10 dark:bg-gold/10', border: 'border-gold/30 dark:border-gold/30' };
      case 'BHNI':
        return { bg: 'bg-purple-50/15 dark:bg-purple-950/10', border: 'border-purple-100/50 dark:border-purple-900/20' };
      case 'SHNI':
        return { bg: 'bg-amber-50/15 dark:bg-amber-950/10', border: 'border-amber-100/50 dark:border-amber-900/20' };
      default:
        return { bg: 'bg-surface-2/30 bg-surface/20', border: 'border-border' };
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => { handleReset(); onClose(); }}
      title={editIpo ? "Edit IPO" : "Add New IPO"}
      size="lg"
      footer={
        <div className="flex items-center justify-between w-full">
          <span className="text-sm font-medium text-text-dim">
            Total P&L: <span className={cn("font-bold ml-1", grandTotal >= 0 ? "text-profit" : "text-loss")}>{grandTotal < 0 ? `▼ ${formatINR(Math.abs(grandTotal))}` : formatINR(grandTotal)}</span>
          </span>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => { handleReset(); onClose(); }}>Cancel</Button>
            <Button size="sm" onClick={handleSubmit} isLoading={isSubmitting} disabled={!isFormValid || isLoadingRows}>
              {editIpo ? "Update IPO" : "Submit IPO"}
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        {/* IPO Details */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h3 className="text-sm font-semibold text-text">IPO Details</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="IPO Name"
              value={ipoName}
              onChange={(e) => setIpoName(e.target.value)}
              placeholder="e.g. Tata Technologies"
              id="ipo-name"
              autoComplete="off"
            />
            <div className="flex flex-col gap-4">
              <CustomDatePicker label="Listing Date" value={listingDate} onChange={setListingDate} id="listing-date" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-xs font-semibold text-text-dim uppercase tracking-wider mb-1.5">IPO Type</label>
              <div className="flex gap-2">
                <button type="button" onClick={() => setIpoType('Mainboard')}
                  className={cn('flex-1 py-2 text-sm font-medium rounded-lg border transition-all cursor-pointer',
                    ipoType === 'Mainboard' ? 'bg-gold border-gold text-surface' : 'border-border text-text-dim hover:bg-surface-2')}>
                  Mainboard
                </button>
                <button type="button" onClick={() => setIpoType('SME')}
                  className={cn('flex-1 py-2 text-sm font-medium rounded-lg border transition-all cursor-pointer',
                    ipoType === 'SME' ? 'bg-chart-3 border-chart-3 text-surface' : 'border-border text-text-dim hover:bg-surface-2')}>
                  SME
                </button>
              </div>
            </div>
            {fy && (
              <div className="flex items-center gap-2 mt-6">
                <span className="text-sm text-text-dim">Financial Year:</span>
                <Badge variant="default">{fy}</Badge>
              </div>
            )}
          </div>
        </div>

        {/* Allotment Allocation Breakdown Section */}
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h3 className="text-sm font-semibold text-text">Allotment Breakdown</h3>
            <button type="button" onClick={handleAddRow} className="text-xs font-semibold text-gold hover:text-gold flex items-center gap-1 cursor-pointer">
              <Plus size={14} /> Add Allotment
            </button>
          </div>

          {isLoadingRows ? (
            <div className="flex flex-col items-center justify-center p-6 text-text-dim text-xs">
              <span>Loading allotments...</span>
            </div>
          ) : (
            <div className="space-y-3">
              {allotmentRows.map((row, idx) => {
                const styles = getRowStyles(row);
                return (
                  <div
                    key={idx}
                    className={cn("relative p-3 pt-4 pr-10 border rounded-xl transition-all duration-200", styles.bg, styles.border)}
                  >
                    {/* Delete Button — Top Right */}
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(idx)}
                      className="absolute top-2 right-2 p-1.5 rounded-lg text-loss hover:text-loss/80 hover:bg-loss-bg transition-all cursor-pointer"
                      title="Remove allotment"
                    >
                      <Trash2 size={14} />
                    </button>

                    <div className="flex flex-wrap items-center gap-3">
                      {/* Account Selector */}
                      <div className="flex-1 min-w-[140px]">
                        <label className="block text-[10px] font-bold text-text-dim uppercase tracking-wide mb-1.5 select-none">Person</label>
                        <CustomSelect value={row.person_id} onChange={(val) => handleRowChange(idx, { person_id: val })} options={accountOptions} placeholder="Select Person..." className="w-full" />
                      </div>

                      {/* Category Selector (Hidden for SME type) */}
                      {ipoType !== 'SME' && (
                        <div className="min-w-[120px]">
                          <label className="block text-[10px] font-bold text-text-dim uppercase tracking-wide mb-1.5 select-none">Category</label>
                          <CustomSelect value={row.category} onChange={(val) => handleRowChange(idx, { category: val as any })} options={categoryOptions} placeholder="Category..." className="w-full" />
                        </div>
                      )}

                      {/* Allotted Applications Count */}
                      <div className="w-[95px]">
                        <label className="block text-[10px] font-bold text-text-dim uppercase tracking-wide mb-1.5 select-none">Allotted App.</label>
                        <input
                          type="number"
                          value={row.allotted}
                          onChange={(e) => handleRowChange(idx, { allotted: e.target.value === '' ? '' : Math.max(1, parseInt(e.target.value) || 0) })}
                          placeholder="e.g. 2"
                          className="w-full text-xs bg-surface border border-border rounded-xl p-2 text-text focus:outline-none focus:ring-1 focus:ring-gold"
                        />
                      </div>

                      {/* Profit Amount — stored as total, NOT multiplied by allotted */}
                      <div className="flex-1 min-w-[100px]">
                        <label className="block text-[10px] font-bold text-text-dim uppercase tracking-wide mb-1.5 text-right select-none">Profit / Loss (₹)</label>
                        <input
                          type="number"
                          value={row.profit}
                          onChange={(e) => handleRowChange(idx, { profit: e.target.value === '' ? '' : (parseInt(e.target.value) || 0) })}
                          placeholder="e.g. 50000"
                          className={cn(
                            "w-full text-xs bg-base border border-border rounded-xl p-2 text-right font-medium focus:outline-none focus:ring-1 focus:ring-gold",
                            Number(row.profit) > 0 ? "text-profit font-bold" :
                            Number(row.profit) < 0 ? "text-loss font-bold" :
                            "text-text"
                          )}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Summed Summary Box */}
          {allotmentRows.length > 0 && (
            <div className="grid grid-cols-3 gap-2.5 p-3.5 bg-gold/10 dark:bg-gold/10 border border-gold/30 dark:border-gold/30 rounded-xl text-xs font-semibold text-text-dim">
              <div>
                <span>Retail: </span>
                <span className="font-bold text-text ml-0.5">
                  {retailAlloted} app ({profitsVisible ? formatINR(retailProfit) : '₹******'})
                </span>
              </div>
              {ipoType !== 'SME' && (
                <>
                  <div>
                    <span>BHNI: </span>
                    <span className="font-bold text-text ml-0.5">
                      {bhniAlloted} app ({profitsVisible ? formatINR(bhniProfit) : '₹******'})
                    </span>
                  </div>
                  <div>
                    <span>SHNI: </span>
                    <span className="font-bold text-text ml-0.5">
                      {shniAlloted} app ({profitsVisible ? formatINR(shniProfit) : '₹******'})
                    </span>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
