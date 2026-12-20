import { useState, useRef, useEffect } from 'react';
import { Lock } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from './Button';
import { useAppStore } from '../../store/useAppStore';
import { cn } from '../../lib/utils';

interface SecurityPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function SecurityPinModal({ isOpen, onClose, onSuccess }: SecurityPinModalProps) {
  const [pin, setPin] = useState<string[]>(['', '', '', '']);
  const [error, setError] = useState(false);
  const inputRefs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ];

  const { addToast } = useAppStore();

  // Reset inputs when opened
  useEffect(() => {
    if (isOpen) {
      setPin(['', '', '', '']);
      setError(false);
      // Autofocus first input after modal opens
      setTimeout(() => {
        inputRefs[0]?.current?.focus();
      }, 100);
    }
  }, [isOpen]);

  const handleChange = (index: number, val: string) => {
    const newVal = val.replace(/[^0-9]/g, '').slice(-1);
    const newPin = [...pin];
    newPin[index] = newVal;
    setPin(newPin);
    setError(false);

    // Auto-focus next input if filled
    if (newVal && index < 3) {
      inputRefs[index + 1]?.current?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    // Backspace to focus previous
    if (e.key === 'Backspace' && !pin[index] && index > 0) {
      inputRefs[index - 1]?.current?.focus();
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const enteredPin = pin.join('');
    const correctPin = import.meta.env.VITE_SECURITY_PIN || '0000';

    if (enteredPin === correctPin) {
      addToast('Profits unlocked successfully', 'success');
      onSuccess();
      onClose();
    } else {
      setError(true);
      setPin(['', '', '', '']);
      inputRefs[0]?.current?.focus();
      addToast('Incorrect security PIN. Please try again.', 'error');
    }
  };

  // Check if all fields are filled to trigger submit automatically
  useEffect(() => {
    if (pin.every(digit => digit !== '')) {
      handleSubmit();
    }
  }, [pin]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="sm" title="Security PIN">
      <div className="flex flex-col items-center text-center p-4">
        {/* Icon Header */}
        <div className="w-12 h-12 rounded-full bg-gold dark:bg-gold flex items-center justify-center mb-4 text-surface">
          <Lock size={22} />
        </div>

        <h3 className="text-lg font-bold text-text">
          Enter Security PIN
        </h3>
        <p className="text-xs text-text-dim mt-1 mb-6">
          Please enter the 4-digit code to reveal profit details
        </p>

        <form onSubmit={handleSubmit} className="space-y-6 w-full">
          {/* PIN Input Grid */}
          <div className="flex justify-center gap-3">
            {pin.map((digit, idx) => (
              <input
                key={idx}
                ref={inputRefs[idx]}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={1}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                data-lpignore="true"
                data-1p-ignore="true"
                data-form-type="other"
                name={`security-pin-digit-${idx}`}
                value={digit}
                onChange={(e) => handleChange(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                style={{ WebkitTextSecurity: 'disc' } as React.CSSProperties}
                className={cn(
                  "w-12 h-14 text-center text-xl font-bold rounded-xl border focus:outline-none focus:ring-2 transition-all",
                  "bg-surface-2 text-text",
                  error 
                    ? "border-loss focus:border-loss focus:ring-loss/20" 
                    : "border-border focus:border-gold focus:ring-gold/20"
                )}
              />
            ))}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              className="flex-1 rounded-xl"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={pin.some(digit => digit === '')}
              className="flex-1 rounded-xl"
            >
              Unlock
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
