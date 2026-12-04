/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { Installment, Transaction } from '../types';
import { Modal } from './Modal';
import {
  Plus,
  Filter,
  Edit,
  Trash2,
  Calendar,
  FileText,
  CheckCircle2,
  Clock,
  Landmark,
  Layers,
  Camera,
  X,
  Search,
  CreditCard,
  AlertCircle,
} from 'lucide-react';

interface InstallmentsProps {
  installments: Installment[];
  totalActiveInstallment?: number;
  formatRupiah: (num: number) => string;
  formatDate: (dateStr: string) => string;
  onAddInstallment: (inst: Omit<Installment, 'id' | 'remaining' | 'paid_amount' | 'status'>) => Promise<boolean>;
  onEditInstallment: (inst: Installment) => Promise<boolean>;
  onDeleteInstallment: (id: string) => Promise<void>;
  onPayInstallment: (trx: Omit<Transaction, 'id'>) => Promise<boolean>;
  filterCreditor: string;
  onSetFilterCreditor: (creditor: string) => void;
}

export const Installments: React.FC<InstallmentsProps> = ({
  installments,
  totalActiveInstallment,
  formatRupiah,
  formatDate,
  onAddInstallment,
  onEditInstallment,
  onDeleteInstallment,
  onPayInstallment,
  filterCreditor,
  onSetFilterCreditor,
}) => {
  // Add / Edit Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingInstallment, setEditingInstallment] = useState<Installment | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Pay Installment Modal State
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [payInstallmentId, setPayInstallmentId] = useState('');
  const [payDate, setPayDate] = useState(new Date().toISOString().split('T')[0]);
  const [payAmount, setPayAmount] = useState('');
  const [payDescription, setPayDescription] = useState('');
  const [payError, setPayError] = useState<string | null>(null);
  const [isPaying, setIsPaying] = useState(false);

  // Form State (Add / Edit)
  const [name, setName] = useState('');
  const [creditor, setCreditor] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [paidAmount, setPaidAmount] = useState(''); // For editing only
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState('');
  const [description, setDescription] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [viewReceipt, setViewReceipt] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Search State
  const [searchQuery, setSearchQuery] = useState('');

  // Extract all unique creditors for filtering
  const uniqueCreditors = Array.from(new Set(installments.map((i) => i.creditor).filter(Boolean)));

  // Active (unpaid) installments
  const activeInstallments = useMemo(
    () => installments.filter((i) => i.status !== 'Lunas' && i.remaining > 0),
    [installments]
  );

  // Total active installment amount across all active installments (matching Dashboard "Cicilan Aktif")
  const computedTotalActive = useMemo(
    () => activeInstallments.reduce((acc, item) => acc + item.remaining, 0),
    [activeInstallments]
  );
  const activeColumnLimit =
    typeof totalActiveInstallment === 'number' && totalActiveInstallment > 0
      ? totalActiveInstallment
      : computedTotalActive;

  // Selected installment for payment
  const selectedPayInstallment = useMemo(
    () => activeInstallments.find((i) => i.id === payInstallmentId) || null,
    [activeInstallments, payInstallmentId]
  );

  // Maximum payable cannot exceed either the selected installment's remaining or the active column total
  const maxPayableAmount = selectedPayInstallment
    ? Math.min(selectedPayInstallment.remaining, activeColumnLimit)
    : 0;

  const parsedPayAmount = parseFloat(payAmount);
  const isPayAmountOverLimit =
    !isNaN(parsedPayAmount) && maxPayableAmount > 0 && parsedPayAmount > maxPayableAmount;

  // Filter installments
  const filteredInstallments = installments.filter((i) => {
    const matchCreditor = filterCreditor === 'all' || i.creditor === filterCreditor;
    const matchSearch =
      i.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      i.creditor.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCreditor && matchSearch;
  });

  // Calculate recap summaries
  let sumTotal = 0;
  let sumPaid = 0;
  let sumRemaining = 0;

  filteredInstallments.forEach((i) => {
    sumTotal += i.total_amount;
    sumPaid += i.paid_amount;
    sumRemaining += i.remaining;
  });

  // Open add modal
  const handleOpenAddModal = () => {
    setEditingInstallment(null);
    setName('');
    setCreditor('');
    setTotalAmount('');
    setPaidAmount('0');
    setStartDate(new Date().toISOString().split('T')[0]);
    setDueDate('');
    setDescription('');
    setReceiptUrl('');
    setFormError(null);
    setIsModalOpen(true);
  };

  // Open edit modal
  const handleOpenEditModal = (inst: Installment) => {
    setEditingInstallment(inst);
    setName(inst.name);
    setCreditor(inst.creditor);
    setTotalAmount(inst.total_amount.toString());
    setPaidAmount(inst.paid_amount.toString());
    setStartDate(inst.start_date);
    setDueDate(inst.due_date || '');
    setDescription(inst.description || '');
    setReceiptUrl(inst.receipt_url || '');
    setFormError(null);
    setIsModalOpen(true);
  };

  // Open Pay Installment Modal
  const handleOpenPayModal = (preselectedInst?: Installment) => {
    if (activeInstallments.length === 0) return;
    const target =
      preselectedInst && preselectedInst.status !== 'Lunas' && preselectedInst.remaining > 0
        ? preselectedInst
        : activeInstallments[0];
    setPayInstallmentId(target.id);
    setPayDate(new Date().toISOString().split('T')[0]);
    setPayAmount('');
    setPayDescription('');
    setPayError(null);
    setIsPayModalOpen(true);
  };

  // Handle Pay Amount Change with immediate feedback
  const handlePayAmountChange = (val: string) => {
    setPayAmount(val);
    setPayError(null);
    const num = parseFloat(val);
    if (!isNaN(num) && maxPayableAmount > 0 && num > maxPayableAmount) {
      setPayError(
        `Jumlah bayar tidak boleh melebihi sisa cicilan aktif (${formatRupiah(maxPayableAmount)}).`
      );
    }
  };

  // Submit Installment Payment (creates 'Cicilan' transaction)
  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayError(null);

    if (!selectedPayInstallment) {
      setPayError('Silakan pilih cicilan aktif yang ingin dibayar.');
      return;
    }

    const amountNum = parseFloat(payAmount);
    if (!payAmount || isNaN(amountNum) || amountNum <= 0) {
      setPayError('Masukkan jumlah pembayaran yang valid (lebih dari 0).');
      return;
    }

    if (amountNum > maxPayableAmount) {
      setPayError(
        `Jumlah pembayaran (${formatRupiah(amountNum)}) tidak boleh melebihi angka cicilan aktif (${formatRupiah(maxPayableAmount)}).`
      );
      return;
    }

    setIsPaying(true);
    const success = await onPayInstallment({
      date: payDate,
      type: 'Cicilan',
      category: 'Pembayaran Cicilan',
      amount: amountNum,
      description: payDescription.trim() || `Bayar cicilan: ${selectedPayInstallment.name}`,
      installment_id: selectedPayInstallment.id,
    });
    setIsPaying(false);

    if (success) {
      setIsPayModalOpen(false);
    }
  };

  // Submit Add / Edit Installment form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim() || !creditor.trim()) {
      setFormError('Nama barang/keperluan dan Kreditur tidak boleh kosong.');
      return;
    }

    const totalNum = parseFloat(totalAmount);
    if (!totalAmount || isNaN(totalNum) || totalNum <= 0) {
      setFormError('Total nilai pinjaman tidak valid.');
      return;
    }

    const paidNum = parseFloat(paidAmount || '0');
    if (editingInstallment && (isNaN(paidNum) || paidNum < 0 || paidNum > totalNum)) {
      setFormError('Jumlah sudah dibayar tidak boleh negatif atau melebihi total pinjaman.');
      return;
    }

    setIsSubmitting(true);

    let success = false;
    if (editingInstallment) {
      const payload: Installment = {
        ...editingInstallment,
        name,
        creditor,
        total_amount: totalNum,
        paid_amount: paidNum,
        remaining: Math.max(0, totalNum - paidNum),
        start_date: startDate,
        due_date: dueDate || null,
        description,
        receipt_url: receiptUrl || null,
        status: paidNum >= totalNum ? 'Lunas' : 'Berjalan',
      };
      success = await onEditInstallment(payload);
    } else {
      const payload = {
        name,
        creditor,
        total_amount: totalNum,
        start_date: startDate,
        due_date: dueDate || null,
        description,
        receipt_url: receiptUrl || null,
      };
      success = await onAddInstallment(payload);
    }

    setIsSubmitting(false);
    if (success) {
      setIsModalOpen(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setFormError('Ukuran file terlalu besar. Maksimal 5MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        const MAX_DIMENSION = 800;
        if (width > height) {
          if (width > MAX_DIMENSION) {
            height *= MAX_DIMENSION / width;
            width = MAX_DIMENSION;
          }
        } else {
          if (height > MAX_DIMENSION) {
            width *= MAX_DIMENSION / height;
            height = MAX_DIMENSION;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.6);
        setReceiptUrl(compressedDataUrl);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header with Filter and Action Buttons */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
            Manajemen Cicilan
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Total {installments.length} cicilan terdaftar · Aktif:{' '}
            <span className="font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
              {formatRupiah(activeColumnLimit)}
            </span>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto">
          {/* Search & Creditor Filter */}
          <div className="grid grid-cols-2 sm:flex gap-2.5 w-full sm:w-auto">
            <div className="relative sm:w-48">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Cari cicilan..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm outline-none font-semibold text-slate-700 dark:text-slate-300 shadow-sm focus:ring-2 focus:ring-primary/20 placeholder:text-slate-400 placeholder:font-normal"
              />
            </div>

            <div className="relative sm:w-44">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <select
                value={filterCreditor}
                onChange={(e) => onSetFilterCreditor(e.target.value)}
                className="w-full pl-9 pr-6 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm outline-none font-semibold text-slate-700 dark:text-slate-300 cursor-pointer appearance-none shadow-sm focus:ring-2 focus:ring-primary/20"
              >
                <option value="all">Semua Kreditur</option>
                {uniqueCreditors.map((cred) => (
                  <option key={cred} value={cred}>
                    {cred}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Primary Actions: Bayar Cicilan & Cicilan Baru */}
          <div className="grid grid-cols-2 sm:flex gap-2.5">
            <button
              type="button"
              onClick={() => handleOpenPayModal()}
              disabled={activeInstallments.length === 0}
              className="bg-amber-500 hover:bg-amber-600 disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-600 text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-sm flex gap-1.5 items-center justify-center cursor-pointer disabled:cursor-not-allowed whitespace-nowrap min-h-[42px]"
            >
              <CreditCard className="w-4 h-4 shrink-0" />
              <span>Bayar Cicilan</span>
            </button>

            <button
              type="button"
              onClick={handleOpenAddModal}
              className="bg-gradient-to-r from-primary to-primary-hover hover:from-primary-hover hover:to-primary-hover text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-md hover:shadow-lg flex gap-1.5 items-center justify-center cursor-pointer whitespace-nowrap min-h-[42px]"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Cicilan Baru</span>
            </button>
          </div>
        </div>
      </div>

      {/* Loan Summary Cards */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        {/* Total Loan */}
        <div className="bg-primary-light/50 dark:bg-primary-light p-3.5 sm:p-5 rounded-2xl border border-primary/40 dark:border-primary/60 shadow-sm">
          <p className="text-primary dark:text-primary text-[10px] sm:text-xs font-bold uppercase tracking-wider mb-1 truncate">
            Total Pinjaman
          </p>
          <h4 className="text-xs sm:text-xl font-black text-slate-900 dark:text-slate-200 tabular-nums truncate">
            {formatRupiah(sumTotal)}
          </h4>
        </div>

        {/* Paid Loan */}
        <div className="bg-emerald-50/50 dark:bg-emerald-950/10 p-3.5 sm:p-5 rounded-2xl border border-emerald-100/70 dark:border-emerald-900/30 shadow-sm">
          <p className="text-emerald-600 dark:text-emerald-400 text-[10px] sm:text-xs font-bold uppercase tracking-wider mb-1 truncate">
            Sudah Dibayar
          </p>
          <h4 className="text-xs sm:text-xl font-black text-emerald-950 dark:text-emerald-200 tabular-nums truncate">
            {formatRupiah(sumPaid)}
          </h4>
        </div>

        {/* Active / Remaining Loan */}
        <div className="bg-rose-50/50 dark:bg-red-950/10 p-3.5 sm:p-5 rounded-2xl border border-rose-100/70 dark:border-red-900/30 shadow-sm">
          <p className="text-rose-600 dark:text-red-400 text-[10px] sm:text-xs font-bold uppercase tracking-wider mb-1 truncate">
            Cicilan Aktif
          </p>
          <h4 className="text-xs sm:text-xl font-black text-rose-950 dark:text-red-200 tabular-nums truncate">
            {formatRupiah(sumRemaining)}
          </h4>
        </div>
      </div>

      {/* Installments Table/List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/60 rounded-2xl shadow-sm overflow-hidden">
        {filteredInstallments.length === 0 ? (
          <div className="text-center p-10 text-slate-400 dark:text-slate-500">
            <Layers className="w-12 h-12 mx-auto mb-3 opacity-20" />
            <p className="font-semibold text-sm">Belum ada cicilan terdaftar.</p>
            <p className="text-xs mt-1">Gunakan tombol "Cicilan Baru" untuk menambahkan cicilan pertama Anda.</p>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="overflow-x-auto hidden md:block">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-100 dark:border-slate-800">
                    <th className="px-6 py-4">Barang / Nama</th>
                    <th className="px-6 py-4">Kreditur</th>
                    <th className="px-6 py-4 text-right">Nilai Pinjaman</th>
                    <th className="px-6 py-4 text-right">Cicilan Aktif (Sisa)</th>
                    <th className="px-6 py-4 text-center">Status</th>
                    <th className="px-6 py-4 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                  {filteredInstallments.map((inst) => {
                    const isLunas = inst.status === 'Lunas' || inst.remaining <= 0;
                    return (
                      <tr
                        key={inst.id}
                        className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors"
                      >
                        <td className="px-6 py-4">
                          <div className="font-extrabold text-slate-900 dark:text-slate-100">{inst.name}</div>
                          <div className="text-[10px] text-slate-400 dark:text-slate-500 font-bold font-mono mt-0.5">
                            Mulai: {formatDate(inst.start_date)}
                          </div>
                          {inst.due_date && (
                            <div className="text-[10px] text-rose-500 font-bold mt-0.5 flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              <span>Jatuh Tempo: {formatDate(inst.due_date)}</span>
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4 font-bold text-slate-700 dark:text-slate-300">
                          {inst.creditor}
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap tabular-nums">
                          <div className="font-extrabold text-slate-900 dark:text-slate-100">
                            {formatRupiah(inst.total_amount)}
                          </div>
                          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
                            Dibayar: {formatRupiah(inst.paid_amount)}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right font-extrabold text-rose-600 dark:text-rose-400 whitespace-nowrap tabular-nums">
                          {formatRupiah(inst.remaining)}
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span
                            className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold ${
                              isLunas
                                ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30'
                                : 'bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/30'
                            }`}
                          >
                            {isLunas ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                            <span>{inst.status}</span>
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-center">
                          <div className="flex gap-1.5 justify-center items-center">
                            {!isLunas && (
                              <button
                                type="button"
                                onClick={() => handleOpenPayModal(inst)}
                                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1"
                                title="Bayar Cicilan Ini"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                <span>Bayar</span>
                              </button>
                            )}
                            {inst.receipt_url && (
                              <button
                                type="button"
                                onClick={() => setViewReceipt(inst.receipt_url!)}
                                className="p-2 text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg cursor-pointer transition-colors"
                                title="Lihat Bukti Bayar"
                              >
                                <FileText className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(inst)}
                              className="p-2 text-primary hover:bg-primary-light dark:hover:bg-primary-light rounded-lg cursor-pointer transition-colors"
                              title="Edit Cicilan"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteInstallment(inst.id)}
                              className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-red-950/30 rounded-lg cursor-pointer transition-colors"
                              title="Hapus"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile View */}
            <div className="block md:hidden divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredInstallments.map((inst) => {
                const isLunas = inst.status === 'Lunas' || inst.remaining <= 0;
                return (
                  <div
                    key={inst.id}
                    className="p-4 space-y-3 hover:bg-slate-50/50 dark:hover:bg-slate-800/10 transition-colors"
                  >
                    <div className="flex justify-between items-start gap-4">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isLunas
                                ? 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30'
                                : 'bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/30'
                            }`}
                          >
                            <span>{inst.status}</span>
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 font-bold truncate max-w-[140px]">
                            {inst.creditor}
                          </span>
                        </div>
                        <div className="font-extrabold text-slate-900 dark:text-slate-100 text-sm">
                          {inst.name}
                        </div>
                        <div className="text-[11px] text-slate-500 font-semibold font-mono tabular-nums">
                          Cicilan Aktif:{' '}
                          <span className="text-rose-600 dark:text-rose-400 font-bold">
                            {formatRupiah(inst.remaining)}
                          </span>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0 tabular-nums">
                        <div className="font-extrabold text-slate-900 dark:text-slate-100 text-sm">
                          {formatRupiah(inst.total_amount)}
                        </div>
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">
                          Dibayar: {formatRupiah(inst.paid_amount)}
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-between items-center pt-1 gap-2">
                      <div className="text-[10px] text-slate-400 flex flex-col gap-0.5">
                        <span>Mulai: {formatDate(inst.start_date)}</span>
                        {inst.due_date && (
                          <span className="text-rose-500 font-bold flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            Tempo: {formatDate(inst.due_date)}
                          </span>
                        )}
                      </div>
                      <div className="flex gap-1.5 items-center">
                        {!isLunas && (
                          <button
                            type="button"
                            onClick={() => handleOpenPayModal(inst)}
                            className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold cursor-pointer flex items-center gap-1 min-h-[36px]"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>Bayar</span>
                          </button>
                        )}
                        {inst.receipt_url && (
                          <button
                            type="button"
                            onClick={() => setViewReceipt(inst.receipt_url!)}
                            className="p-2 text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg cursor-pointer"
                            title="Lihat Bukti Bayar"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(inst)}
                          className="p-2 text-primary hover:bg-primary-light rounded-lg cursor-pointer"
                          title="Edit Cicilan"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteInstallment(inst.id)}
                          className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                          title="Hapus"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* PAY INSTALLMENT MODAL (Directly centered in device viewport) */}
      <Modal
        isOpen={isPayModalOpen}
        onClose={() => setIsPayModalOpen(false)}
        title="Bayar Cicilan"
        subtitle="Pembayaran otomatis tercatat ke riwayat & mengurangi saldo"
      >
        <form onSubmit={handlePaySubmit} className="space-y-3">
          {payError && (
            <div className="p-2.5 bg-rose-50 dark:bg-red-950/30 border border-rose-200 dark:border-red-900/50 rounded-xl flex items-start gap-2 text-xs text-rose-600 dark:text-rose-400 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{payError}</span>
            </div>
          )}

          {/* Active Installment Selection */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wide">
              Pilih Cicilan Aktif
            </label>
            <select
              required
              value={payInstallmentId}
              onChange={(e) => {
                setPayInstallmentId(e.target.value);
                setPayAmount('');
                setPayError(null);
              }}
              className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs sm:text-sm dark:bg-slate-950 dark:text-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer font-semibold"
            >
              {activeInstallments.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.creditor}) - Sisa: {formatRupiah(i.remaining)}
                </option>
              ))}
            </select>
          </div>

          {/* Active Installment Column Reference Box */}
          {selectedPayInstallment && (
            <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40">
              <div>
                <p className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wide">
                  Sisa Cicilan Ini
                </p>
                <p className="text-sm font-black text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                  {formatRupiah(selectedPayInstallment.remaining)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                  Total Cicilan Aktif
                </p>
                <p className="text-sm font-black text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
                  {formatRupiah(activeColumnLimit)}
                </p>
              </div>
            </div>
          )}

          {/* Date + Amount compact row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wide">
                Tanggal Bayar
              </label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  onKeyDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    const target = e.target as HTMLInputElement;
                    if ('showPicker' in target) {
                      try {
                        target.showPicker();
                      } catch {}
                    }
                  }}
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs sm:text-sm dark:bg-slate-950 dark:text-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                  Jumlah Bayar (Rp)
                </label>
                {maxPayableAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => handlePayAmountChange(maxPayableAmount.toString())}
                    className="text-[10px] font-bold text-primary hover:underline cursor-pointer"
                  >
                    Lunasi
                  </button>
                )}
              </div>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                  Rp
                </div>
                <input
                  type="number"
                  required
                  min="1"
                  max={maxPayableAmount || undefined}
                  step="any"
                  value={payAmount}
                  onChange={(e) => handlePayAmountChange(e.target.value)}
                  placeholder={`Maks ${maxPayableAmount.toLocaleString('id-ID')}`}
                  className={`w-full pl-9 pr-3 py-2.5 border rounded-xl outline-none text-xs sm:text-sm dark:bg-slate-950 dark:text-slate-200 font-bold tabular-nums focus:ring-2 ${
                    isPayAmountOverLimit
                      ? 'border-rose-500 focus:ring-rose-500/20 focus:border-rose-500'
                      : 'border-slate-200 dark:border-slate-800 focus:ring-primary/20 focus:border-primary'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Keterangan */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wide">
              Keterangan (Opsional)
            </label>
            <input
              type="text"
              value={payDescription}
              onChange={(e) => setPayDescription(e.target.value)}
              placeholder="Misal: Angsuran bulan ke-3"
              className="w-full px-3 py-2.5 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs sm:text-sm dark:bg-slate-950 dark:text-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>

          {/* Footer Buttons */}
          <div className="flex gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/60">
            <button
              type="button"
              onClick={() => setIsPayModalOpen(false)}
              className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-semibold text-xs sm:text-sm transition cursor-pointer min-h-[42px]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isPaying || isPayAmountOverLimit || !selectedPayInstallment}
              className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-xs sm:text-sm transition-all shadow flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed min-h-[42px]"
            >
              <CreditCard className="w-4 h-4" />
              <span>{isPaying ? 'Memproses...' : 'Bayar Sekarang'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Installment Modal (Add / Edit) */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingInstallment ? 'Edit Cicilan' : 'Tambah Cicilan Baru'}
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          {formError && (
            <div className="p-2.5 bg-rose-50 dark:bg-red-950/30 border border-rose-200 dark:border-red-900/50 rounded-xl flex items-start gap-2 text-xs text-rose-600 dark:text-rose-400 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {/* Name & Creditor compact grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wide">
                Barang / Keperluan
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Cicilan Motor"
                className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs sm:text-sm dark:bg-slate-950 dark:text-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary font-medium"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wide">
                Kreditur
              </label>
              <div className="relative">
                <Landmark className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  required
                  list="existingCreditors"
                  value={creditor}
                  onChange={(e) => setCreditor(e.target.value)}
                  placeholder="FIF, Adira, Bank"
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs sm:text-sm dark:bg-slate-950 dark:text-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
                <datalist id="existingCreditors">
                  {uniqueCreditors.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
            </div>
          </div>

          {/* Amount Settings */}
          <div className={editingInstallment ? 'grid grid-cols-2 gap-3' : 'block'}>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wide">
                Total Pinjaman (Rp)
              </label>
              <input
                type="number"
                required
                min="1"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                placeholder="Contoh: 15000000"
                className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs sm:text-sm dark:bg-slate-950 dark:text-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary font-semibold tabular-nums"
              />
            </div>

            {editingInstallment && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wide">
                  Sudah Dibayar (Rp)
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  max={totalAmount || undefined}
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  placeholder="Contoh: 5000000"
                  className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs sm:text-sm dark:bg-slate-950 dark:text-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary font-semibold tabular-nums"
                />
              </div>
            )}
          </div>

          {/* Dates Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wide">
                Tanggal Mulai
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                onKeyDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  const target = e.target as HTMLInputElement;
                  if ('showPicker' in target) {
                    try {
                      target.showPicker();
                    } catch {}
                  }
                }}
                className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs sm:text-sm dark:bg-slate-950 dark:text-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wide">
                Jatuh Tempo
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                onKeyDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  const target = e.target as HTMLInputElement;
                  if ('showPicker' in target) {
                    try {
                      target.showPicker();
                    } catch {}
                  }
                }}
                className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs sm:text-sm dark:bg-slate-950 dark:text-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer"
              />
            </div>
          </div>

          {/* Compact Note + Receipt row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wide">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Misal: tenor 12 bulan"
                className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs sm:text-sm dark:bg-slate-950 dark:text-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wide">
                Bukti Foto
              </label>
              <div className="flex items-center gap-2">
                <label className="flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 flex-1">
                  <Camera className="w-4 h-4" />
                  <span>{receiptUrl ? 'Ganti' : 'Upload'}</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
                {receiptUrl && (
                  <button
                    type="button"
                    onClick={() => setReceiptUrl('')}
                    className="p-2 bg-rose-50 dark:bg-rose-950/30 text-rose-500 rounded-xl hover:bg-rose-100 transition cursor-pointer"
                    title="Hapus Foto"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Actions Footer */}
          <div className="flex gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/60">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl font-semibold text-xs sm:text-sm transition cursor-pointer min-h-[42px]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 py-2.5 bg-gradient-to-r from-primary to-primary-hover text-white rounded-xl font-bold text-xs sm:text-sm transition-all shadow flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 min-h-[42px]"
            >
              <span>{isSubmitting ? 'Menyimpan...' : 'Simpan'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* View Receipt Modal */}
      <Modal
        isOpen={Boolean(viewReceipt)}
        onClose={() => setViewReceipt(null)}
        title="Bukti Pembayaran"
        maxWidthClass="max-w-xl"
      >
        {viewReceipt && (
          <div className="overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center min-h-[240px]">
            <img src={viewReceipt} alt="Bukti Bayar" className="max-w-full max-h-[70dvh] object-contain" />
          </div>
        )}
      </Modal>
    </div>
  );
};
