import { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import type { TpinRecord } from '../../types';

interface TpinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (person_name: string, tpin_code: string, broker_pin?: string, phone?: string) => Promise<any>;
  editingTpin?: TpinRecord | null;
}

export function TpinModal({ isOpen, onClose, onSave, editingTpin }: TpinModalProps) {
  const [personName, setPersonName] = useState('');
  const [tpinCode, setTpinCode] = useState('');
  const [brokerPin, setBrokerPin] = useState('');
  const [phone, setPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (editingTpin) {
        setPersonName(editingTpin.person_name);
        setTpinCode(editingTpin.tpin_code || '');
        setBrokerPin(editingTpin.broker_pin || '');
        setPhone(editingTpin.phone || '');
      } else {
        setPersonName('');
        setTpinCode('');
        setBrokerPin('');
        setPhone('');
      }
      setError('');
    }
  }, [isOpen, editingTpin]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!personName.trim()) {
      setError('Person name is required');
      return;
    }
    if (tpinCode.trim() && !/^\d{6}$/.test(tpinCode.trim())) {
      setError('TPIN must be exactly 6 digits');
      return;
    }
    if (brokerPin.trim() && !/^\d{4}$/.test(brokerPin.trim())) {
      setError('Broker PIN must be exactly 4 digits');
      return;
    }
    if (phone.trim() && !/^\d{10}$/.test(phone.trim())) {
      setError('Phone number must be exactly 10 digits');
      return;
    }

    setIsSubmitting(true);
    const { error: saveError } = await onSave(
      personName.trim().toUpperCase(),
      tpinCode.trim(),
      brokerPin.trim(),
      phone.trim()
    );
    setIsSubmitting(false);

    if (!saveError) {
      onClose();
    } else {
      setError(saveError.message || 'Failed to save TPIN');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingTpin ? 'Edit TPIN' : 'Add New TPIN'}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} isLoading={isSubmitting}>
            Save
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-loss-bg border border-loss/30 text-loss text-sm rounded-lg">
            {error}
          </div>
        )}

        <Input
          label="Person Name"
          value={personName}
          onChange={(e) => setPersonName(e.target.value.toUpperCase())}
          placeholder="e.g. MEMBER 1"
          required
        />

        <Input
          label="10-Digit Phone Number"
          value={phone}
          onChange={(e) => {
            const val = e.target.value.replace(/\D/g, '').slice(0, 10);
            setPhone(val);
          }}
          placeholder="9876543210 (Optional)"
          maxLength={10}
          type="text"
          inputMode="numeric"
        />

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="6-Digit TPIN"
            labelClassName="truncate whitespace-nowrap text-xs sm:text-sm"
            value={tpinCode}
            onChange={(e) => {
              const val = e.target.value.replace(/\D/g, '').slice(0, 6);
              setTpinCode(val);
            }}
            placeholder="123456 (Optional)"
            maxLength={6}
            type="text"
            inputMode="numeric"
            pattern="\d{6}"
          />

          <Input
            label="4-Digit PIN"
            labelClassName="truncate whitespace-nowrap text-xs sm:text-sm"
            value={brokerPin}
            onChange={(e) => {
              const val = e.target.value.replace(/\D/g, '').slice(0, 4);
              setBrokerPin(val);
            }}
            placeholder="1234 (Broker PIN)"
            maxLength={4}
            type="text"
            inputMode="numeric"
            pattern="\d{4}"
          />
        </div>
        
        {/* Hidden submit button to allow Enter key submission */}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
