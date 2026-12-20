import { useState, useRef, useEffect, useMemo } from 'react';
import {
  Users,
  CreditCard,
  QrCode,
  Search,
  Plus,
  X,
  ChevronDown,
  ChevronsUpDown,
  ChevronsDownUp,
  Copy,
  Trash2,
  Edit3,
  UploadCloud,
  MoreVertical,
  Download
} from 'lucide-react';
import QRCode from 'react-qr-code';
import { useUpi } from '../hooks/useUpi';
import { useAuth } from '../hooks/useAuth';
import { useAppStore } from '../store/useAppStore';
import { cn } from '../lib/utils';
import type { UpiPerson, Bank } from '../types';
import {
  AVATAR_PALETTE,
  resolvePersonAvatarColors,
  suggestNewPersonColor
} from '../lib/avatarColors';

export function UpiPage() {
  const { isEditor } = useAuth();
  const { addToast } = useAppStore();
  const {
    people,
    isLoading,
    createPerson,
    editPerson,
    removePerson,
    createBank,
    editBank,
    removeBank
  } = useUpi();

  // Search & Expand State
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  // Dropdown States
  const [activePersonMenuId, setActivePersonMenuId] = useState<string | null>(null);
  const [activeBankMenuId, setActiveBankMenuId] = useState<string | null>(null);

  // Modal States
  const [isPersonModalOpen, setIsPersonModalOpen] = useState(false);
  const [personModalMode, setPersonModalMode] = useState<'add' | 'edit'>('add');
  const [personModalId, setPersonModalId] = useState<string | null>(null);
  const [personNameInput, setPersonNameInput] = useState('');
  const [selectedColor, setSelectedColor] = useState('purple');

  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [bankModalMode, setBankModalMode] = useState<'add' | 'edit'>('add');
  const [bankModalPersonId, setBankModalPersonId] = useState('');
  const [bankModalBankId, setBankModalBankId] = useState<string | null>(null);
  const [activeBankType, setActiveBankType] = useState<'upi' | 'qr_image'>('upi');
  const [bankNameInput, setBankNameInput] = useState('');
  const [upiIdInput, setUpiIdInput] = useState('');
  
  // QR Upload
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string | null>(null);
  const [oldQrImageUrl, setOldQrImageUrl] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Qr Enlarged View Modal
  const [isQrViewModalOpen, setIsQrViewModalOpen] = useState(false);
  const [qrViewPersonName, setQrViewPersonName] = useState('');
  const [qrViewBank, setQrViewBank] = useState<Bank | null>(null);

  // Confirm Delete Modal
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [confirmTitle, setConfirmTitle] = useState('');
  const [confirmMessage, setConfirmMessage] = useState('');
  const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);


  // Close dropdowns on clicking outside
  useEffect(() => {
    const handleOutsideClick = () => {
      setActivePersonMenuId(null);
      setActiveBankMenuId(null);
    };
    document.addEventListener('click', handleOutsideClick);
    return () => {
      document.removeEventListener('click', handleOutsideClick);
    };
  }, []);

  // Image Compression Utility
  const compressImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.src = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(img.src);
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas context not available'));

        let width = img.width;
        let height = img.height;
        const maxDim = 400;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(img, 0, 0, width, height);

        try {
          const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
          resolve(dataUrl);
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = (err) => reject(err);
    });
  };

  const handleFileChange = (file: File) => {
    if (!file.type.startsWith('image/')) {
      addToast('Invalid file format. Please select an image.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      addToast('File too large (Max 5MB)', 'error');
      return;
    }
    setSelectedFile(file);
    setQrPreviewUrl(URL.createObjectURL(file));
  };

  const removeSelectedFile = () => {
    setSelectedFile(null);
    if (qrPreviewUrl && qrPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(qrPreviewUrl);
    }
    setQrPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setUploadProgress(0);
  };

  const toggleExpand = (id: string) => {
    const newSet = new Set(expandedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setExpandedIds(newSet);
  };

  const isAllExpanded = people.length > 0 && expandedIds.size === people.length;

  const toggleAll = () => {
    if (isAllExpanded) {
      setExpandedIds(new Set());
    } else {
      setExpandedIds(new Set(people.map((p) => p.id)));
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text).then(
      () => addToast('UPI ID copied to clipboard', 'success'),
      () => addToast('Failed to copy', 'error')
    );
  };

  const handleDownload = async (url: string, filename: string) => {
    try {
      addToast('Preparing download...', 'info');
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
      addToast('Downloaded successfully', 'success');
    } catch (e) {
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.download = filename;
      a.click();
    }
  };

  // CRUD Operations Triggers
  const openAddPersonModal = () => {
    setPersonModalMode('add');
    setPersonNameInput('');
    const suggested = suggestNewPersonColor(people);
    setSelectedColor(suggested);
    setIsPersonModalOpen(true);
  };

  const openEditPersonModal = (person: UpiPerson) => {
    setPersonModalMode('edit');
    setPersonModalId(person.id);
    setPersonNameInput(person.name);
    const assigned = avatarColorMap.get(person.id)?.id || person.color || 'purple';
    setSelectedColor(assigned);
    setIsPersonModalOpen(true);
    setActivePersonMenuId(null);
  };

  const triggerSavePerson = async () => {
    if (!personNameInput.trim()) {
      addToast('Name is required', 'error');
      return;
    }
    let success = false;
    if (personModalMode === 'add') {
      success = await createPerson(personNameInput, selectedColor);
    } else if (personModalId) {
      success = await editPerson(personModalId, personNameInput, selectedColor);
    }
    if (success) setIsPersonModalOpen(false);
  };

  const triggerDeletePerson = (person: UpiPerson) => {
    setActivePersonMenuId(null);
    setConfirmTitle('Delete person?');
    setConfirmMessage(`This will permanently delete ${person.name} and all associated bank accounts.`);
    setConfirmAction(() => async () => {
      await removePerson(person.id);
      setIsConfirmModalOpen(false);
    });
    setIsConfirmModalOpen(true);
  };

  const openAddBankModal = (personId: string) => {
    setBankModalMode('add');
    setBankModalPersonId(personId);
    setBankNameInput('');
    setUpiIdInput('');
    setActiveBankType('upi');
    removeSelectedFile();
    setOldQrImageUrl(null);
    setIsBankModalOpen(true);
    setActivePersonMenuId(null);
  };

  const openEditBankModal = (personId: string, bank: Bank) => {
    setBankModalMode('edit');
    setBankModalPersonId(personId);
    setBankModalBankId(bank.id);
    setBankNameInput(bank.bank_name);
    setActiveBankType(bank.type);
    if (bank.type === 'upi') {
      setUpiIdInput(bank.upi_id || '');
      removeSelectedFile();
    } else {
      setUpiIdInput('');
      setOldQrImageUrl(bank.qr_image_url);
      setQrPreviewUrl(bank.qr_image_url);
    }
    setIsBankModalOpen(true);
    setActiveBankMenuId(null);
  };

  const triggerSaveBank = async () => {
    if (!bankNameInput.trim()) {
      addToast('Bank Name is required', 'error');
      return;
    }

    let upiId: string | null = null;
    let qrImageUrl: string | null = null;

    if (activeBankType === 'upi') {
      upiId = upiIdInput.trim();
      if (!upiId) {
        addToast('UPI ID is required', 'error');
        return;
      }
      if (!upiId.includes('@')) {
        addToast('Invalid UPI ID format (must contain @)', 'error');
        return;
      }
    } else {
      if (selectedFile) {
        setUploadProgress(40);
        try {
          qrImageUrl = await compressImage(selectedFile);
          setUploadProgress(100);
        } catch (e) {
          addToast('Failed to compress QR image', 'error');
          return;
        }
      } else if (oldQrImageUrl) {
        qrImageUrl = oldQrImageUrl;
      } else {
        addToast('Please select or drag a QR code image', 'error');
        return;
      }
    }

    let success = false;
    if (bankModalMode === 'add') {
      success = await createBank(bankModalPersonId, activeBankType, bankNameInput, upiId, qrImageUrl);
      if (success) {
        // Expand the person accordion on add
        setExpandedIds((prev) => new Set([...prev, bankModalPersonId]));
      }
    } else if (bankModalBankId) {
      success = await editBank(bankModalBankId, bankModalPersonId, activeBankType, bankNameInput, upiId, qrImageUrl);
    }

    if (success) setIsBankModalOpen(false);
  };

  const triggerDeleteBank = (personId: string, bank: Bank) => {
    setActiveBankMenuId(null);
    setConfirmTitle('Delete bank account?');
    setConfirmMessage(`This will permanently delete the ${bank.bank_name} account details.`);
    setConfirmAction(() => async () => {
      await removeBank(bank.id, personId);
      setIsConfirmModalOpen(false);
    });
    setIsConfirmModalOpen(true);
  };

  // Search filtering logic
  const query = searchQuery.trim().toLowerCase();
  const filteredPeople = people
    .map((p) => {
      const nameMatch = p.name.toLowerCase().includes(query);
      const matchingBanks = (p.banks || []).filter(
        (b) =>
          b.bank_name.toLowerCase().includes(query) ||
          (b.upi_id && b.upi_id.toLowerCase().includes(query))
      );
      if (nameMatch) return p;
      if (matchingBanks.length > 0) {
        return { ...p, banks: matchingBanks };
      }
      return null;
    })
    .filter(Boolean) as UpiPerson[];

  // Deterministically compute high-contrast avatar colors for all displayed people
  const avatarColorMap = useMemo(() => {
    return resolvePersonAvatarColors(filteredPeople);
  }, [filteredPeople]);

  const totalPeopleCount = people.length;
  const totalBanksCount = people.reduce((sum, p) => sum + (p.banks || []).length, 0);
  const totalUpiCount = people.reduce((sum, p) => sum + (p.banks || []).filter((b) => b.type === 'upi').length, 0);

  return (
    <div className="max-w-5xl mx-auto px-1 sm:px-4 py-4">
      {/* Header Stat Cards */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-6">
        <div className="bg-surface border border-border rounded-2xl p-2.5 sm:p-4 flex flex-col sm:flex-row items-center gap-1.5 sm:gap-4 shadow-sm text-center sm:text-left">
          <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Users size={16} className="sm:size-5" />
          </div>
          <div className="min-w-0 w-full">
            <p className="text-[9px] sm:text-xs font-semibold text-text-dim uppercase tracking-wider truncate">People</p>
            <p className="text-xs sm:text-xl font-bold mt-0.5">{totalPeopleCount}</p>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-2.5 sm:p-4 flex flex-col sm:flex-row items-center gap-1.5 sm:gap-4 shadow-sm text-center sm:text-left">
          <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CreditCard size={16} className="sm:size-5" />
          </div>
          <div className="min-w-0 w-full">
            <p className="text-[9px] sm:text-xs font-semibold text-text-dim uppercase tracking-wider truncate">Accounts</p>
            <p className="text-xs sm:text-xl font-bold mt-0.5">{totalBanksCount}</p>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-2.5 sm:p-4 flex flex-col sm:flex-row items-center gap-1.5 sm:gap-4 shadow-sm text-center sm:text-left">
          <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <QrCode size={16} className="sm:size-5" />
          </div>
          <div className="min-w-0 w-full">
            <p className="text-[9px] sm:text-xs font-semibold text-text-dim uppercase tracking-wider truncate">UPI IDs</p>
            <p className="text-xs sm:text-xl font-bold mt-0.5">{totalUpiCount}</p>
          </div>
        </div>
      </div>

      {/* Filter and Control Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-6">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3.5 top-3 text-text-dim" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, bank, or UPI ID..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-gold/20 focus:border-gold text-text"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleAll}
            title={isAllExpanded ? "Collapse All" : "Expand All"}
            className="flex items-center justify-center h-10 w-10 rounded-xl border border-border hover:bg-surface-2 dark:hover:bg-surface text-text-dim transition"
          >
            {isAllExpanded ? <ChevronsUpDown size={16} /> : <ChevronsDownUp size={16} />}
          </button>
          {isEditor && (
            <button
              onClick={openAddPersonModal}
              className="flex items-center gap-1.5 px-4 h-10 rounded-xl bg-gold hover:bg-gold text-white font-medium text-xs shadow-sm transition"
            >
              <Plus size={16} />
              Add Person
            </button>
          )}
        </div>
      </div>

      {/* Main List */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <div className="h-8 w-8 rounded-full border-2 border-gold border-t-transparent animate-spin"></div>
          <p className="text-sm text-text-dim">Loading UPI data…</p>
        </div>
      ) : filteredPeople.length === 0 ? (
        <div className="bg-surface border border-border rounded-3xl p-16 flex flex-col items-center justify-center text-center shadow-sm">
          <Users size={40} className="text-text-dim text-text mb-3" />
          <p className="text-sm font-semibold text-text-dim">
            {searchQuery ? 'No matching people or bank details found.' : 'No family members added yet.'}
          </p>
          {isEditor && !searchQuery && (
            <button
              onClick={openAddPersonModal}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gold hover:bg-gold text-white font-medium text-xs mt-4 shadow-sm transition"
            >
              <Plus size={16} />
              Add your first person
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filteredPeople.map((person, index) => {
            const isExpanded = expandedIds.has(person.id);
            const avatarColor = avatarColorMap.get(person.id) || AVATAR_PALETTE[0]!;
            const banksList = person.banks || [];

            return (
              <div
                key={person.id}
                className="bg-surface border border-border rounded-2xl shadow-sm h-fit relative"
              >
                {/* Person Header */}
                <div
                  onClick={() => toggleExpand(person.id)}
                  className="flex items-center justify-between p-4 cursor-pointer hover:bg-surface-2/50 dark:hover:bg-surface/10 select-none"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="h-8 w-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 border border-black/5 dark:border-white/10 shadow-xs transition-colors"
                      style={{
                        backgroundColor: avatarColor.bg,
                        color: avatarColor.text,
                      }}
                    >
                      {person.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm text-text truncate">{person.name}</h4>
                      <p className="text-[10px] text-text-dim mt-0.5">
                        {banksList.length} bank account{banksList.length === 1 ? '' : 's'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {isEditor && (
                      <div className="relative">
                        <button
                          onClick={() => setActivePersonMenuId(activePersonMenuId === person.id ? null : person.id)}
                          className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-surface-2 dark:hover:bg-surface text-text-dim hover:text-text-dim dark:hover:text-gray-200 transition"
                        >
                          <MoreVertical size={16} />
                        </button>
                        {activePersonMenuId === person.id && (
                          <div className={cn(
                            "absolute right-0 w-36 bg-surface border border-border rounded-xl shadow-lg p-1 z-50",
                            index >= filteredPeople.length - 1 ? "bottom-full mb-1" : "top-full mt-1"
                          )}>
                            <button
                              onClick={() => openAddBankModal(person.id)}
                              className="w-full flex items-center gap-2 px-2 py-1.5 text-left rounded-lg text-xs text-text hover:bg-surface-2 transition"
                            >
                              <Plus size={14} />
                              Add Account
                            </button>
                            <button
                              onClick={() => openEditPersonModal(person)}
                              className="w-full flex items-center gap-2 px-2 py-1.5 text-left rounded-lg text-xs text-text hover:bg-surface-2 transition"
                            >
                              <Edit3 size={14} />
                              Edit
                            </button>
                            <button
                              onClick={() => triggerDeletePerson(person)}
                              className="w-full flex items-center gap-2 px-2 py-1.5 text-left rounded-lg text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 transition"
                            >
                              <Trash2 size={14} />
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleExpand(person.id);
                      }}
                      className="h-8 w-8 flex items-center justify-center rounded-lg text-text-dim hover:bg-surface-2 dark:hover:bg-surface transition"
                    >
                      <ChevronDown
                        size={16}
                        className={`transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
                      />
                    </button>
                  </div>
                </div>

                {/* Accordion Content */}
                {isExpanded && (
                  <div className="border-t border-border/80 p-3 space-y-2 rounded-b-2xl">
                    {banksList.length === 0 ? (
                      <p className="py-4 text-center text-xs text-text-dim">No bank accounts linked to this person</p>
                    ) : (
                      banksList.map((bank, bankIndex) => {
                        const upiUrl = bank.type === 'qr_image' ? '' : `upi://pay?pa=${bank.upi_id}&pn=${encodeURIComponent(person.name)}&cu=INR`;

                        return (
                          <div
                            key={bank.id}
                            className="flex items-center justify-between p-3 rounded-xl bg-surface/40 border border-border/40 hover:border-border transition group"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                onClick={() => {
                                  setQrViewPersonName(person.name);
                                  setQrViewBank(bank);
                                  setIsQrViewModalOpen(true);
                                }}
                                className="cursor-pointer h-9 w-9 rounded-lg border border-border bg-white flex items-center justify-center overflow-hidden shrink-0 hover:border-gold transition shadow-sm p-0.5"
                                title="Click to enlarge QR Code"
                              >
                                {bank.type === 'qr_image' ? (
                                  bank.qr_image_url && <img src={bank.qr_image_url} alt="QR" className="w-full h-full object-cover" />
                                ) : (
                                  <QRCode value={upiUrl} size={32} level="M" />
                                )}
                              </div>

                              <div className="min-w-0">
                                <p className="text-xs font-bold text-text truncate">{bank.bank_name}</p>
                                <p className="text-[10px] text-text-dim font-mono mt-0.5 truncate">
                                  {bank.type === 'qr_image' ? 'QR Code Image' : bank.upi_id}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                              {bank.type === 'upi' && bank.upi_id && (
                                <button
                                  onClick={() => handleCopy(bank.upi_id || '')}
                                  className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-gray-200/50 dark:hover:bg-surface text-text-dim hover:text-text-dim dark:hover:text-gray-200 transition"
                                  title="Copy UPI ID"
                                >
                                  <Copy size={14} />
                                </button>
                              )}

                              {isEditor && (
                                <div className="relative">
                                  <button
                                    onClick={() => setActiveBankMenuId(activeBankMenuId === bank.id ? null : bank.id)}
                                    className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-gray-200/50 dark:hover:bg-surface text-text-dim hover:text-text-dim dark:hover:text-gray-200 transition"
                                  >
                                    <MoreVertical size={14} />
                                  </button>
                                  {activeBankMenuId === bank.id && (
                                    <div className={cn(
                                      "absolute right-0 w-28 bg-surface border border-border rounded-xl shadow-lg p-1 z-50",
                                      (index >= filteredPeople.length - 1 && bankIndex >= banksList.length - 1) ? "bottom-full mb-1" : "top-full mt-1"
                                    )}>
                                      <button
                                        onClick={() => openEditBankModal(person.id, bank)}
                                        className="w-full flex items-center gap-2 px-2 py-1.5 text-left rounded-lg text-xs text-text hover:bg-surface-2 transition"
                                      >
                                        <Edit3 size={12} />
                                        Edit
                                      </button>
                                      <button
                                        onClick={() => triggerDeleteBank(person.id, bank)}
                                        className="w-full flex items-center gap-2 px-2 py-1.5 text-left rounded-lg text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 transition"
                                      >
                                        <Trash2 size={12} />
                                        Delete
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== PERSON MODAL ==================== */}
      {isPersonModalOpen && (
        <div
          onClick={() => setIsPersonModalOpen(false)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#16231B]/40 dark:bg-[#050B08]/80 px-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-surface border border-border rounded-3xl w-full max-w-md shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <h3 className="font-bold text-sm tracking-tight text-text">
                {personModalMode === 'add' ? 'Add Person' : 'Edit Person'}
              </h3>
              <button
                onClick={() => setIsPersonModalOpen(false)}
                className="text-text-dim hover:text-text-dim dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-[10px] font-semibold text-text-dim uppercase tracking-wider mb-2">Full Name</label>
                <input
                  type="text"
                  value={personNameInput}
                  onChange={(e) => setPersonNameInput(e.target.value)}
                  placeholder="e.g. John Doe"
                  className="w-full px-4 py-2 rounded-xl border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-gold/20 focus:border-gold text-text"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-text-dim uppercase tracking-wider mb-2">Avatar Color</label>
                <div className="flex items-center gap-2 flex-wrap">
                  {AVATAR_PALETTE.map((color) => {
                    const isSelected = selectedColor === color.id;
                    return (
                      <button
                        key={color.id}
                        type="button"
                        onClick={() => setSelectedColor(color.id)}
                        title={color.name}
                        className={`w-8 h-8 rounded-full flex items-center justify-center border transition-all ${
                          isSelected
                            ? 'ring-2 ring-offset-2 ring-gold dark:ring-offset-surface scale-105 shadow-sm'
                            : 'border-black/10 dark:border-white/10 hover:scale-105'
                        }`}
                        style={{
                          backgroundColor: color.bg,
                          color: color.text,
                        }}
                      >
                        <span className="font-bold text-xs">A</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-surface-2 bg-surface/50 border-t border-border flex justify-end gap-2">
              <button
                onClick={() => setIsPersonModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-border text-xs font-semibold text-text-dim text-text-dim hover:bg-surface-2 dark:hover:bg-surface transition"
              >
                Cancel
              </button>
              <button
                onClick={triggerSavePerson}
                className="px-4 py-2 rounded-xl bg-gold hover:bg-gold text-white text-xs font-semibold shadow-sm transition"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== BANK MODAL ==================== */}
      {isBankModalOpen && (
        <div
          onClick={() => setIsBankModalOpen(false)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#16231B]/40 dark:bg-[#050B08]/80 px-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-surface border border-border rounded-3xl w-full max-w-md shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <h3 className="font-bold text-sm tracking-tight text-text">
                {bankModalMode === 'add' ? 'Add Bank Account' : 'Edit Bank Account'}
              </h3>
              <button
                onClick={() => setIsBankModalOpen(false)}
                className="text-text-dim hover:text-text-dim dark:hover:text-gray-200 transition"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {/* Segmented Tab Control */}
              <div className="flex p-1 bg-surface-2 bg-surface rounded-xl mb-4 select-none">
                <button
                  onClick={() => setActiveBankType('upi')}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition ${
                    activeBankType === 'upi'
                      ? 'bg-surface text-text shadow-sm'
                      : 'text-text-dim hover:text-text'
                  }`}
                >
                  UPI
                </button>
                <button
                  onClick={() => setActiveBankType('qr_image')}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition ${
                    activeBankType === 'qr_image'
                      ? 'bg-surface text-text shadow-sm'
                      : 'text-text-dim hover:text-text'
                  }`}
                >
                  QR Code
                </button>
              </div>

              <div>
                <label className="block text-[10px] font-semibold text-text-dim uppercase tracking-wider mb-2">Bank Name</label>
                <input
                  type="text"
                  value={bankNameInput}
                  onChange={(e) => setBankNameInput(e.target.value)}
                  placeholder="e.g. HDFC Bank, SBI"
                  className="w-full px-4 py-2.5 rounded-xl border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-gold/20 focus:border-gold text-text"
                />
              </div>

              {activeBankType === 'upi' ? (
                <div>
                  <label className="block text-[10px] font-semibold text-text-dim uppercase tracking-wider mb-2">UPI ID</label>
                  <input
                    type="text"
                    value={upiIdInput}
                    onChange={(e) => setUpiIdInput(e.target.value)}
                    placeholder="e.g. name@okhdfcbank"
                    className="w-full px-4 py-2.5 rounded-xl border border-border bg-surface text-sm focus:outline-none focus:ring-2 focus:ring-gold/20 focus:border-gold text-text"
                  />
                  <p className="text-[9px] text-text-dim mt-1.5">Must be a valid format containing @ symbol</p>
                </div>
              ) : (
                <div>
                  <label className="block text-[10px] font-semibold text-text-dim uppercase tracking-wider mb-2">QR Code Image</label>
                  {!qrPreviewUrl ? (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed border-border hover:border-gold dark:hover:border-gold rounded-2xl p-6 flex flex-col items-center justify-center gap-2.5 cursor-pointer bg-surface-2/50 bg-surface/30 transition text-center select-none min-h-[150px]"
                    >
                      <UploadCloud size={28} className="text-text-dim" />
                      <div className="text-xs font-semibold text-gold dark:text-gold">
                        Drag & drop an image, or click to browse
                      </div>
                      <p className="text-[9px] text-text-dim">Supports PNG, JPG (Max 5MB)</p>
                      <input
                        type="file"
                        ref={fileInputRef}
                        accept="image/*"
                        onChange={(e) => e.target.files?.[0] && handleFileChange(e.target.files[0])}
                        className="hidden"
                      />
                    </div>
                  ) : (
                    <div className="relative border border-border rounded-xl overflow-hidden bg-surface-2 bg-surface flex items-center justify-center p-2">
                      <img src={qrPreviewUrl} alt="QR Code Preview" className="max-h-[150px] object-contain rounded-lg" />
                      <button
                        onClick={removeSelectedFile}
                        className="absolute top-2 right-2 h-7 w-7 rounded-full bg-[#16231B]/40 dark:bg-[#050B08]/80 hover:bg-black text-white flex items-center justify-center transition"
                      >
                        <X size={14} />
                      </button>
                      {uploadProgress > 0 && (
                        <div className="absolute bottom-0 left-0 w-full h-1 bg-surface-2 bg-surface">
                          <div className="h-full bg-gold transition-all duration-200" style={{ width: `${uploadProgress}%` }}></div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="px-6 py-4 bg-surface-2 bg-surface/50 border-t border-border flex justify-end gap-2">
              <button
                onClick={() => setIsBankModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-border text-xs font-semibold text-text-dim text-text-dim hover:bg-surface-2 dark:hover:bg-surface transition"
              >
                Cancel
              </button>
              <button
                onClick={triggerSaveBank}
                className="px-4 py-2 rounded-xl bg-gold hover:bg-gold text-white text-xs font-semibold shadow-sm transition"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== QR VIEW MODAL ==================== */}
      {isQrViewModalOpen && qrViewBank && (
        <div
          onClick={() => setIsQrViewModalOpen(false)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#16231B]/40 dark:bg-[#050B08]/80 px-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-surface border border-border rounded-3xl w-full max-w-sm shadow-2xl p-6 relative"
          >
            <button
              onClick={() => setIsQrViewModalOpen(false)}
              className="absolute top-4 right-4 text-text-dim hover:text-text-dim dark:hover:text-gray-200 transition"
            >
              <X size={18} />
            </button>

            <h3 className="font-bold text-base text-text text-center tracking-tight">QR Code</h3>
            <p className="text-xs text-text-dim text-center mt-1">{qrViewPersonName} - {qrViewBank.bank_name}</p>

            <div className="my-6 aspect-square w-full max-w-[250px] mx-auto rounded-2xl bg-white flex items-center justify-center overflow-hidden p-3 border border-border">
              {qrViewBank.type === 'qr_image' ? (
                <img src={qrViewBank.qr_image_url || ''} alt="QR Code" className="w-full h-full object-contain" />
              ) : (
                <QRCode
                  id="qr-svg-element"
                  value={`upi://pay?pa=${qrViewBank.upi_id}&pn=${encodeURIComponent(qrViewPersonName)}&cu=INR`}
                  size={200}
                  level="M"
                />
              )}
            </div>

            <p className="text-center font-mono text-xs font-semibold text-text-dim text-text-dim select-all mb-6 break-all">
              {qrViewBank.type === 'qr_image' ? 'QR Code Image' : qrViewBank.upi_id}
            </p>

            <div className="flex gap-2.5">
              {qrViewBank.type === 'upi' && qrViewBank.upi_id && (
                <button
                  onClick={() => handleCopy(qrViewBank.upi_id || '')}
                  className="flex-1 flex items-center justify-center gap-1.5 h-10 rounded-xl border border-border hover:bg-surface-2 dark:hover:bg-surface text-xs font-semibold text-text-dim text-text-dim transition"
                >
                  <Copy size={14} />
                  Copy UPI ID
                </button>
              )}
              <button
                onClick={() => {
                  if (qrViewBank.type === 'qr_image') {
                    handleDownload(qrViewBank.qr_image_url || '', `${qrViewPersonName.replace(/\s+/g, '_')}_${qrViewBank.bank_name.replace(/\s+/g, '_')}_QR.png`);
                  } else {
                    const svgElement = document.getElementById("qr-svg-element");
                    if (svgElement) {
                      const svgString = new XMLSerializer().serializeToString(svgElement);
                      const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
                      const blobURL = window.URL.createObjectURL(svgBlob);
                      const image = new Image();
                      image.onload = () => {
                        const canvas = document.createElement("canvas");
                        canvas.width = 250;
                        canvas.height = 250;
                        const context = canvas.getContext("2d");
                        if (context) {
                          context.drawImage(image, 0, 0);
                          const png = canvas.toDataURL("image/png");
                          const a = document.createElement('a');
                          a.href = png;
                          a.download = `${qrViewPersonName.replace(/\s+/g, '_')}_${qrViewBank.bank_name.replace(/\s+/g, '_')}_QR.png`;
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                        }
                        window.URL.revokeObjectURL(blobURL);
                      };
                      image.src = blobURL;
                    }
                  }
                }}
                className="flex-1 flex items-center justify-center gap-1.5 h-10 rounded-xl bg-gold hover:bg-gold text-white text-xs font-semibold shadow-sm transition"
              >
                <Download size={14} />
                Download QR
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== CONFIRM MODAL ==================== */}
      {isConfirmModalOpen && (
        <div
          onClick={() => setIsConfirmModalOpen(false)}
          className="fixed inset-0 z-[110] flex items-center justify-center bg-[#16231B]/40 dark:bg-[#050B08]/80 backdrop-blur-sm px-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-surface border border-border rounded-3xl w-full max-w-sm shadow-xl p-6 relative z-10"
            style={{ backgroundColor: 'var(--surface)' }}
          >
            <h3 className="font-bold text-sm text-text">{confirmTitle}</h3>
            <p className="text-xs text-text-dim mt-2 leading-relaxed">{confirmMessage}</p>
            <div className="flex justify-end gap-2 mt-5">
              <button
                onClick={() => setIsConfirmModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-border text-xs font-semibold text-text-dim hover:bg-surface-2 dark:hover:bg-surface transition"
              >
                Cancel
              </button>
              <button
                onClick={confirmAction || undefined}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-sm transition"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
