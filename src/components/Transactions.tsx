/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Transaction, TransactionType, Installment } from '../types';
import { Modal } from './Modal';
import {
  Plus,
  Search,
  Filter,
  Download,
  Edit,
  Trash2,
  Calendar,
  FileText,
  Tag,
  Wallet,
  AlertCircle,
} from 'lucide-react';

interface TransactionsProps {
  transactions: Transaction[];
  installments: Installment[];
  formatRupiah: (num: number) => string;
  formatDate: (dateStr: string) => string;
  onAddTransaction: (trx: Omit<Transaction, 'id'>) => Promise<boolean>;
  onEditTransaction: (trx: Transaction) => Promise<boolean>;
  onDeleteTransaction: (id: string) => Promise<void>;
  showGlobalAdd?: boolean;
  onCloseGlobalAdd?: () => void;
}

export const Transactions: React.FC<TransactionsProps> = ({
  transactions,
  installments,
  formatRupiah,
  formatDate,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  showGlobalAdd,
  onCloseGlobalAdd,
}) => {
  // Filters State
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Form State
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [type, setType] = useState<TransactionType>('Pendapatan');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [installmentId, setInstallmentId] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filtered transactions
  const filteredTransactions = transactions.filter((t) => {
    const matchesSearch =
      t.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = typeFilter === 'all' || t.type === typeFilter;
    return matchesSearch && matchesType;
  });

  // Export CSV
  const handleExportCSV = () => {
    if (transactions.length === 0) return;

    const headers = ['Tanggal', 'Tipe', 'Kategori', 'Jumlah', 'Keterangan'];
    const csvContent = [
      headers.join(','),
      ...filteredTransactions.map((t) =>
        [t.date, t.type, t.category, t.amount, `"${t.description.replace(/"/g, '""')}"`].join(',')
      ),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'ArtaQu_Transaksi.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleOpenAddModal = () => {
    setEditingTransaction(null);
    setDate(new Date().toISOString().split('T')[0]);
    setType('Pendapatan');
    setCategory('');
    setAmount('');
    setDescription('');
    setInstallmentId('');
    setFormError(null);
    setIsModalOpen(true);
  };

  React.useEffect(() => {
    if (showGlobalAdd && onCloseGlobalAdd) {
      handleOpenAddModal();
      onCloseGlobalAdd();
    }
  }, [showGlobalAdd, onCloseGlobalAdd]);

  // Open modal for editing
  const handleOpenEditModal = (trx: Transaction) => {
    setEditingTransaction(trx);
    setDate(trx.date);
    setType(trx.type);
    setCategory(trx.category);
    setAmount(trx.amount.toString());
    setDescription(trx.description);
    setInstallmentId(trx.installment_id || '');
    setFormError(null);
    setIsModalOpen(true);
  };

  // Max allowed when editing an existing Cicilan record
  const editingLinkedInstallment =
    editingTransaction && editingTransaction.type === 'Cicilan' && editingTransaction.installment_id
      ? installments.find((i) => i.id === editingTransaction.installment_id) || null
      : null;

  const maxEditCicilanAmount = editingLinkedInstallment && editingTransaction
    ? editingLinkedInstallment.remaining + editingTransaction.amount
    : undefined;

  // Submit form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedAmount = parseFloat(amount);
    if (!amount || isNaN(parsedAmount) || parsedAmount <= 0) {
      setFormError('Jumlah uang tidak valid!');
      return;
    }

    if (
      editingTransaction?.type === 'Cicilan' &&
      maxEditCicilanAmount !== undefined &&
      parsedAmount > maxEditCicilanAmount
    ) {
      setFormError(
        `Jumlah bayar cicilan tidak boleh melebihi sisa cicilan aktif (${formatRupiah(maxEditCicilanAmount)}).`
      );
      return;
    }

    setIsSubmitting(true);

    const isEditingCicilan = editingTransaction?.type === 'Cicilan';
    const payload = {
      date,
      type: isEditingCicilan ? ('Cicilan' as TransactionType) : type,
      category: isEditingCicilan ? 'Pembayaran Cicilan' : category,
      amount: parsedAmount,
      description,
      installment_id: isEditingCicilan ? installmentId : null,
    };

    let success = false;
    if (editingTransaction) {
      success = await onEditTransaction({ ...payload, id: editingTransaction.id });
    } else {
      success = await onAddTransaction(payload);
    }

    setIsSubmitting(false);
    if (success) {
      setIsModalOpen(false);
    }
  };

  // Badge styles
  const getBadgeClass = (trxType: TransactionType) => {
    switch (trxType) {
      case 'Pendapatan':
        return 'bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30';
      case 'Pengeluaran':
        return 'bg-rose-50 dark:bg-red-950/20 text-rose-600 dark:text-red-400 border border-rose-100 dark:border-rose-900/30';
      case 'Piutang':
        return 'bg-primary-light dark:bg-primary-light text-primary dark:text-primary border border-primary dark:border-primary';
      case 'Cicilan':
        return 'bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/30';
    }
  };

  const getAmountColor = (trxType: TransactionType) => {
    switch (trxType) {
      case 'Pendapatan':
      case 'Piutang':
        return 'text-emerald-600 dark:text-emerald-400';
      case 'Pengeluaran':
      case 'Cicilan':
        return 'text-rose-600 dark:text-rose-400';
    }
  };

  const isEditingCicilan = editingTransaction?.type === 'Cicilan';

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header and Add Button */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Riwayat Transaksi</h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Total {transactions.length} transaksi tercatat
          </p>
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex-1 sm:flex-none bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 px-4 py-3 rounded-xl text-xs font-semibold transition-all shadow-sm hover:shadow-md flex gap-2 items-center justify-center cursor-pointer"
            title="Ekspor ke CSV"
          >
            <Download className="w-5 h-5" />
            <span className="hidden sm:inline">Ekspor</span>
          </button>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="flex-2 sm:flex-none w-full sm:w-auto bg-gradient-to-r from-primary to-primary-hover hover:from-primary-hover hover:to-primary-hover text-white px-5 py-3 rounded-xl text-xs font-semibold transition-all duration-300 shadow-md hover:shadow-lg flex gap-2 items-center justify-center cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
          >
            <Plus className="w-5 h-5" />
            <span>Tambah</span>
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/60 p-4 rounded-xl shadow-sm">
        {/* Search */}
        <div className="relative md:col-span-2">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400" />
          <input
            type="text"
            placeholder="Cari kategori atau deskripsi..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary dark:text-slate-200"
          />
        </div>

        {/* Type Filter */}
        <div className="relative">
          <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400" />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary dark:text-slate-200 cursor-pointer appearance-none"
          >
            <option value="all">Semua Jenis</option>
            <option value="Pendapatan">Pendapatan</option>
            <option value="Pengeluaran">Pengeluaran</option>
            <option value="Piutang">Piutang</option>
            <option value="Cicilan">Cicilan</option>
          </select>
        </div>
      </div>

      {/* Transactions Container */}
      <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/60 rounded-2xl shadow-sm overflow-hidden">
        {filteredTransactions.length === 0 ? (
          <div className="text-center p-12 text-slate-400 dark:text-slate-500">
            <Wallet className="w-12 h-12 mx-auto mb-3 opacity-20" />
            <p className="font-semibold text-xs">Tidak ada transaksi yang cocok.</p>
            <p className="text-xs mt-1">Coba sesuaikan kata kunci pencarian atau filter Anda.</p>
          </div>
        ) : (
          <>
            {/* Desktop View */}
            <div className="overflow-x-auto hidden md:block">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-100 dark:border-slate-800">
                    <th className="px-6 py-4">Tanggal</th>
                    <th className="px-6 py-4">Jenis</th>
                    <th className="px-6 py-4">Kategori</th>
                    <th className="px-6 py-4">Deskripsi</th>
                    <th className="px-6 py-4 text-right">Jumlah</th>
                    <th className="px-6 py-4 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                  {filteredTransactions.map((trx) => (
                    <tr
                      key={trx.id}
                      className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors"
                    >
                      <td className="px-6 py-4.5 whitespace-nowrap text-xs font-semibold font-mono text-slate-500">
                        {formatDate(trx.date)}
                      </td>
                      <td className="px-6 py-4.5 whitespace-nowrap">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${getBadgeClass(trx.type)}`}>
                          {trx.type}
                        </span>
                      </td>
                      <td className="px-6 py-4.5 font-bold text-slate-800 dark:text-slate-200">
                        {trx.category}
                      </td>
                      <td className="px-6 py-4.5 text-slate-500 max-w-[220px] truncate" title={trx.description}>
                        {trx.description || '-'}
                      </td>
                      <td className={`px-6 py-4.5 text-right font-extrabold whitespace-nowrap tabular-nums ${getAmountColor(trx.type)}`}>
                        {trx.type === 'Pendapatan' || trx.type === 'Piutang' ? '+' : '-'} {formatRupiah(trx.amount)}
                      </td>
                      <td className="px-6 py-4.5 whitespace-nowrap text-center">
                        <div className="flex gap-2 justify-center">
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(trx)}
                            className="p-2 text-primary hover:bg-primary-light dark:hover:bg-primary-light rounded-lg cursor-pointer transition-colors"
                            title="Edit"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(trx.id)}
                            className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-red-950/30 rounded-lg cursor-pointer transition-colors"
                            title="Hapus"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile View */}
            <div className="block md:hidden divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredTransactions.map((trx) => (
                <div
                  key={trx.id}
                  className="p-4 space-y-3 hover:bg-slate-50/50 dark:hover:bg-slate-800/10 transition-colors"
                >
                  <div className="flex justify-between items-start gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="font-bold text-slate-900 dark:text-slate-100 text-xs truncate">
                        {trx.category}
                      </div>
                      <div className="text-[10px] text-slate-400 font-semibold font-mono">
                        {formatDate(trx.date)}
                      </div>
                    </div>
                    <div className={`text-xs font-extrabold whitespace-nowrap tabular-nums ${getAmountColor(trx.type)}`}>
                      {trx.type === 'Pendapatan' || trx.type === 'Piutang' ? '+' : '-'} {formatRupiah(trx.amount)}
                    </div>
                  </div>

                  {trx.description && (
                    <p className="text-[11px] text-slate-500 truncate" title={trx.description}>
                      {trx.description}
                    </p>
                  )}

                  <div className="flex justify-between items-center pt-1">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getBadgeClass(trx.type)}`}>
                      {trx.type}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(trx)}
                        className="p-2 text-primary hover:bg-primary-light rounded-lg cursor-pointer"
                        title="Edit"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTransaction(trx.id)}
                        className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                        title="Hapus"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Transaction Modal (Add / Edit) - Viewport-locked Portal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingTransaction ? 'Edit Transaksi' : 'Tambah Transaksi'}
        subtitle={!isEditingCicilan ? 'Pembayaran cicilan dilakukan di menu Cicilan' : undefined}
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          {formError && (
            <div className="p-2.5 bg-rose-50 dark:bg-red-950/30 border border-rose-200 dark:border-red-900/50 rounded-xl flex items-start gap-2 text-xs text-rose-600 dark:text-rose-400 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {/* Row 1: Date + Type */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wide">
                Tanggal
              </label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  onKeyDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    const target = e.target as HTMLInputElement;
                    if ('showPicker' in target) {
                      try {
                        target.showPicker();
                      } catch {}
                    }
                  }}
                  className="w-full pl-9 pr-2.5 py-2 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs sm:text-sm dark:bg-slate-950 dark:text-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wide">
                Jenis
              </label>
              {isEditingCicilan ? (
                <div className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl text-xs sm:text-sm bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                  Cicilan
                </div>
              ) : (
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as TransactionType)}
                  className="w-full px-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs sm:text-sm dark:bg-slate-950 dark:text-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer"
                >
                  <option value="Pendapatan">Pendapatan</option>
                  <option value="Pengeluaran">Pengeluaran</option>
                  <option value="Piutang">Piutang (Memberi)</option>
                </select>
              )}
            </div>
          </div>

          {/* Row 2: Category + Amount */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wide">
                Kategori
              </label>
              <div className="relative">
                <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  required
                  disabled={isEditingCicilan}
                  value={isEditingCicilan ? 'Pembayaran Cicilan' : category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Makanan, Gaji"
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs sm:text-sm dark:bg-slate-950 dark:text-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wide">
                Jumlah (Rp)
              </label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                  Rp
                </div>
                <input
                  type="number"
                  required
                  min="1"
                  max={maxEditCicilanAmount}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="150000"
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs sm:text-sm dark:bg-slate-950 dark:text-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary font-semibold tabular-nums"
                />
              </div>
            </div>
          </div>

          {isEditingCicilan && editingLinkedInstallment && (
            <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40 text-[11px] text-amber-800 dark:text-amber-300 font-semibold">
              Cicilan: {editingLinkedInstallment.name} · Maksimal bayar:{' '}
              <span className="font-bold tabular-nums">{formatRupiah(maxEditCicilanAmount || 0)}</span>
            </div>
          )}

          {/* Row 3: Description */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wide">
              Keterangan (Opsional)
            </label>
            <div className="relative">
              <FileText className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Misal: belanja bulanan supermarket"
                className="w-full pl-9 pr-3 py-2 border border-slate-200 dark:border-slate-800 rounded-xl outline-none text-xs sm:text-sm dark:bg-slate-950 dark:text-slate-200 focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>
          </div>

          {/* Action Buttons */}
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
    </div>
  );
};
