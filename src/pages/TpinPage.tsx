import { useState, useMemo } from 'react';
import { Plus, Edit2, Trash2, Key, Copy, Check } from 'lucide-react';
import { useTpin } from '../hooks/useTpin';
import { useAuth } from '../hooks/useAuth';
import { useAppStore } from '../store/useAppStore';
import { Button } from '../components/ui/Button';
import { SearchInput } from '../components/ui/SearchInput';
import { TpinModal } from '../components/tpin/TpinModal';
import type { TpinRecord } from '../types';

export function TpinPage() {
  const { tpins, isLoading, addTpin, updateTpin, deleteTpin } = useTpin();
  const { userRole } = useAuth();
  const { addToast } = useAppStore();
  const canEdit = userRole === 'editor';

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTpin, setEditingTpin] = useState<TpinRecord | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTpins = useMemo(() => {
    if (!searchQuery) return tpins;
    const lowerQuery = searchQuery.toLowerCase();
    return tpins.filter(t => 
      t.person_name.toLowerCase().includes(lowerQuery) || 
      (t.tpin_code && t.tpin_code.includes(lowerQuery)) ||
      (t.phone && t.phone.includes(lowerQuery))
    );
  }, [tpins, searchQuery]);

  const handleAdd = () => {
    setEditingTpin(null);
    setIsModalOpen(true);
  };

  const handleEdit = (tpin: TpinRecord) => {
    setEditingTpin(tpin);
    setIsModalOpen(true);
  };

  const handleSave = async (person_name: string, tpin_code: string, broker_pin?: string, phone?: string) => {
    if (editingTpin) {
      return await updateTpin(editingTpin.id, { person_name, tpin_code, broker_pin, phone });
    } else {
      return await addTpin(person_name, tpin_code, broker_pin, phone);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to delete TPIN for ${name}?`)) {
      await deleteTpin(id);
    }
  };

  const handleCopy = (text: string, id: string, type: 'tpin' | 'broker' | 'phone') => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(`${id}-${type}`);
      const typeLabel = type === 'tpin' ? 'TPIN' : type === 'broker' ? 'Broker PIN' : 'Phone Number';
      addToast(`${typeLabel} copied to clipboard`, 'success');
      setTimeout(() => setCopiedId(null), 2000);
    }).catch(() => {
      const typeLabel = type === 'tpin' ? 'TPIN' : type === 'broker' ? 'Broker PIN' : 'Phone Number';
      addToast(`Failed to copy ${typeLabel}`, 'error');
    });
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto h-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text flex items-center gap-2">
            <Key className="text-gold" />
            TPIN Management
          </h1>
          <p className="text-sm text-text-dim mt-0.5">
            Manage your CDSL TPINs for quick access
          </p>
        </div>
        {canEdit && (
          <Button onClick={handleAdd} className="w-full sm:w-auto">
            <Plus size={18} className="mr-2" />
            Add TPIN
          </Button>
        )}
      </div>

      {/* Content */}
      {tpins.length > 0 && (
        <div className="flex items-center gap-4">
          <SearchInput 
            value={searchQuery} 
            onChange={setSearchQuery} 
            placeholder="Search by name or TPIN..."
            className="flex-1 md:max-w-md"
          />
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="bg-surface rounded-xl border border-border p-5 min-h-[190px] skeleton" />
          ))}
        </div>
      ) : tpins.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 md:p-12 bg-surface rounded-2xl border border-border border-dashed">
          <div className="w-16 h-16 rounded-full bg-surface-2 flex items-center justify-center mb-4 text-text-dim">
            <Key size={32} />
          </div>
          <h3 className="text-lg font-semibold text-text mb-2">No TPINs added yet</h3>
          <p className="text-text-dim text-center mb-6 max-w-sm">
            Add your TPINs here to easily copy them when verifying sell orders.
          </p>
          {canEdit && (
            <Button onClick={handleAdd}>
              <Plus size={18} className="mr-2" />
              Add First TPIN
            </Button>
          )}
        </div>
      ) : filteredTpins.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 bg-surface rounded-2xl border border-border border-dashed">
          <p className="text-text-dim">No TPINs found matching "{searchQuery}"</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTpins.map((tpin) => (
            <div
              key={tpin.id}
              className="bg-surface rounded-xl border border-border p-5 flex flex-col gap-4 shadow-sm hover:border-gold/30 hover:shadow-md transition-all group relative overflow-hidden"
            >
              {/* Subtle glass glow in background */}
              <div className="absolute -inset-24 bg-gradient-to-br from-gold/5 to-transparent rounded-full blur-2xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />

              <div className="flex items-center justify-between relative z-10">
                <h3 className="font-semibold text-lg text-text truncate pr-2">
                  {tpin.person_name}
                </h3>
                {canEdit && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleEdit(tpin)}
                      className="p-1.5 text-text-dim hover:text-gold hover:bg-gold/10 rounded-lg transition-smooth cursor-pointer"
                      title="Edit"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button
                      onClick={() => handleDelete(tpin.id, tpin.person_name)}
                      className="p-1.5 text-text-dim hover:text-loss hover:bg-loss/10 rounded-lg transition-smooth cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2 relative z-10">
                {/* 10-Digit Phone Number (Ready to Copy) */}
                <div className="flex items-center justify-between bg-surface-2 p-3 rounded-lg border border-border">
                  <div className="flex flex-col">
                    <span className="text-[10px] text-text-dim uppercase font-semibold tracking-wider mb-0.5">Phone Number (10-Digit)</span>
                    <div className="font-mono text-base sm:text-lg font-bold tracking-wider text-blue-600 dark:text-blue-400">
                      {tpin.phone || <span className="text-text-dim/40 font-normal text-sm font-sans">—</span>}
                    </div>
                  </div>
                  {tpin.phone ? (
                    <button
                      onClick={() => handleCopy(tpin.phone!, tpin.id, 'phone')}
                      className="flex items-center justify-center p-2 rounded-md bg-surface border border-border text-text hover:text-blue-500 hover:border-blue-500 transition-colors cursor-pointer shrink-0"
                      title="Copy Phone Number"
                    >
                      {copiedId === `${tpin.id}-phone` ? <Check size={18} className="text-profit" /> : <Copy size={18} />}
                    </button>
                  ) : (
                    <div className="p-2 text-text-dim/20 select-none" title="No phone number set">
                      <Copy size={18} />
                    </div>
                  )}
                </div>

                {/* 4-Digit Broker PIN (Placed along with Phone Number) */}
                <div className="flex items-center justify-between bg-surface-2 p-3 rounded-lg border border-border">
                  <div className="flex flex-col">
                    <span className="text-[10px] text-text-dim uppercase font-semibold tracking-wider mb-0.5">4-Digit Broker PIN</span>
                    <div className="font-mono text-xl font-bold tracking-widest text-emerald-600 dark:text-emerald-400">
                      {tpin.broker_pin ? tpin.broker_pin : <span className="text-text-dim/40 font-normal text-sm font-sans">—</span>}
                    </div>
                  </div>
                  {tpin.broker_pin ? (
                    <button
                      onClick={() => handleCopy(tpin.broker_pin!, tpin.id, 'broker')}
                      className="flex items-center justify-center p-2 rounded-md bg-surface border border-border text-text hover:text-emerald-500 hover:border-emerald-500 transition-colors cursor-pointer shrink-0"
                      title="Copy Broker PIN"
                    >
                      {copiedId === `${tpin.id}-broker` ? <Check size={18} className="text-profit" /> : <Copy size={18} />}
                    </button>
                  ) : (
                    <div className="p-2 text-text-dim/20 select-none" title="No Broker PIN set">
                      <Copy size={18} />
                    </div>
                  )}
                </div>

                {/* 6-Digit TPIN Box */}
                <div className="flex items-center justify-between bg-surface-2 p-3 rounded-lg border border-border">
                  <div className="flex flex-col">
                    <span className="text-[10px] text-text-dim uppercase font-semibold tracking-wider mb-0.5">6-Digit TPIN</span>
                    <div className="font-mono text-xl font-bold tracking-widest text-gold-dark">
                      {tpin.tpin_code ? tpin.tpin_code : <span className="text-text-dim/40 font-normal text-sm font-sans">—</span>}
                    </div>
                  </div>
                  {tpin.tpin_code ? (
                    <button
                      onClick={() => handleCopy(tpin.tpin_code, tpin.id, 'tpin')}
                      className="flex items-center justify-center p-2 rounded-md bg-surface border border-border text-text hover:text-gold hover:border-gold transition-colors cursor-pointer shrink-0"
                      title="Copy TPIN"
                    >
                      {copiedId === `${tpin.id}-tpin` ? <Check size={18} className="text-profit" /> : <Copy size={18} />}
                    </button>
                  ) : (
                    <div className="p-2 text-text-dim/20 select-none" title="No TPIN set">
                      <Copy size={18} />
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {isModalOpen && (
        <TpinModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSave={handleSave}
          editingTpin={editingTpin}
        />
      )}
    </div>
  );
}
