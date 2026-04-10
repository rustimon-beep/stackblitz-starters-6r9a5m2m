"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

const STATUS_OPTIONS = [
  "Новый",
  "Заказ размещен",
  "В работе",
  "В пути",
  "Частично поставлен",
  "Поставлен",
  "Отменен",
];

const EMPTY_FORM = {
  article: "",
  name: "",
  quantity: "",
  clientOrder: "",
  orderDate: "",
  plannedDate: "",
  status: "Новый",
  deliveredDate: "",
  comment: "",
};

function formatDateTime(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}:00`;
}

function statusClasses(status: string) {
  if (status === "Поставлен") {
    return "bg-emerald-100 text-emerald-700 border border-emerald-200";
  }
  if (status === "Отменен") {
    return "bg-rose-100 text-rose-700 border border-rose-200";
  }
  if (status === "В пути" || status === "Частично поставлен") {
    return "bg-violet-100 text-violet-700 border border-violet-200";
  }
  return "bg-slate-100 text-slate-700 border border-slate-200";
}

type OrderRow = {
  id: number;
  article: string | null;
  name: string | null;
  quantity: string | null;
  client_order: string | null;
  order_date: string | null;
  planned_date: string | null;
  status: string | null;
  delivered_date: string | null;
  comment: string | null;
  updated_by: string | null;
  updated_at: string | null;
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [actor, setActor] = useState("Ты");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);

  const loadOrders = async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .order("id", { ascending: false });

    if (error) {
      console.error("Ошибка загрузки:", error);
    } else {
      setOrders(data || []);
    }

    setLoading(false);
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const filteredOrders = useMemo(() => {
    return orders.filter((row) => {
      const text =
        `${row.article || ""} ${row.name || ""} ${row.client_order || ""} ${row.comment || ""}`.toLowerCase();
      const matchesSearch = text.includes(search.toLowerCase());
      const matchesStatus =
        statusFilter === "all" ? true : row.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [orders, search, statusFilter]);

  const stats = useMemo(() => {
    return {
      total: orders.length,
      inProgress: orders.filter((x) =>
        ["Новый", "Заказ размещен", "В работе", "В пути", "Частично поставлен"].includes(
          x.status || ""
        )
      ).length,
      delivered: orders.filter((x) => x.status === "Поставлен").length,
      overdue: orders.filter(
        (x) =>
          x.planned_date &&
          x.status !== "Поставлен" &&
          x.status !== "Отменен" &&
          new Date(x.planned_date) < new Date(new Date().toDateString())
      ).length,
    };
  }, [orders]);

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const openCreate = () => {
    resetForm();
    setOpen(true);
  };

  const openEdit = (row: OrderRow) => {
    setEditingId(row.id);
    setForm({
      article: row.article || "",
      name: row.name || "",
      quantity: row.quantity || "",
      clientOrder: row.client_order || "",
      orderDate: row.order_date || "",
      plannedDate: row.planned_date || "",
      status: row.status || "Новый",
      deliveredDate: row.delivered_date || "",
      comment: row.comment || "",
    });
    setOpen(true);
  };

  const saveForm = async () => {
    if (!form.article || !form.name || !form.quantity) return;

    const payload = {
      article: form.article,
      name: form.name,
      quantity: form.quantity,
      client_order: form.clientOrder,
      order_date: form.orderDate || null,
      planned_date: form.plannedDate || null,
      status: form.status,
      delivered_date: form.deliveredDate || null,
      comment: form.comment,
      updated_by: actor,
      updated_at: formatDateTime(),
    };

    if (editingId) {
      const { error } = await supabase
        .from("orders")
        .update(payload)
        .eq("id", editingId);

      if (error) {
        console.error("Ошибка обновления:", error);
        return;
      }
    } else {
      const { error } = await supabase.from("orders").insert(payload);

      if (error) {
        console.error("Ошибка добавления:", error);
        return;
      }
    }

    setOpen(false);
    resetForm();
    loadOrders();
  };

  const removeRow = async (id: number) => {
    const { error } = await supabase.from("orders").delete().eq("id", id);

    if (error) {
      console.error("Ошибка удаления:", error);
      return;
    }

    loadOrders();
  };

  return (
    <div className="min-h-screen bg-slate-100 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
                Общая таблица заказов
              </h1>
              <p className="mt-2 text-sm text-slate-500">
                Простая система для тебя и поставщика: добавление, редактирование,
                поиск, статусы и контроль поставки.
              </p>
            </div>

            <div className="flex flex-col gap-3 md:items-end">
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-500">Кто сейчас работает:</span>
                <select
                  value={actor}
                  onChange={(e) => setActor(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-slate-400"
                >
                  <option value="Ты">Ты</option>
                  <option value="Поставщик">Поставщик</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={openCreate}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
                >
                  Добавить заказ
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <StatCard title="Всего заказов" value={stats.total} />
          <StatCard title="В работе" value={stats.inProgress} />
          <StatCard title="Поставлено" value={stats.delivered} />
          <StatCard title="Просрочено" value={stats.overdue} />
        </div>

        <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 md:p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по артикулу, наименованию, заказу"
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none placeholder:text-slate-400 focus:border-slate-400 md:max-w-md"
            />

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-slate-400"
            >
              <option value="all">Все статусы</option>
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="min-w-[1300px] w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Артикул</th>
                  <th className="px-4 py-3 font-semibold">Наименование</th>
                  <th className="px-4 py-3 font-semibold">Кол-во</th>
                  <th className="px-4 py-3 font-semibold">Клиентский заказ</th>
                  <th className="px-4 py-3 font-semibold">Дата заказа</th>
                  <th className="px-4 py-3 font-semibold">Плановая дата</th>
                  <th className="px-4 py-3 font-semibold">Статус</th>
                  <th className="px-4 py-3 font-semibold">Дата поставки</th>
                  <th className="px-4 py-3 font-semibold">Комментарий</th>
                  <th className="px-4 py-3 font-semibold">Последнее изменение</th>
                  <th className="px-4 py-3 text-right font-semibold">Действия</th>
                </tr>
              </thead>
              <tbody className="bg-white">
                {loading ? (
                  <tr>
                    <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                      Загрузка...
                    </td>
                  </tr>
                ) : filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                      Ничего не найдено. Добавь первый заказ или измени фильтр.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((row) => (
                    <tr key={row.id} className="border-t border-slate-100 align-top">
                      <td className="px-4 py-3 font-medium text-slate-900">{row.article}</td>
                      <td className="px-4 py-3 text-slate-700">{row.name}</td>
                      <td className="px-4 py-3 text-slate-700">{row.quantity}</td>
                      <td className="px-4 py-3 text-slate-700">{row.client_order}</td>
                      <td className="px-4 py-3 text-slate-700">{row.order_date}</td>
                      <td className="px-4 py-3 text-slate-700">{row.planned_date}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${statusClasses(
                            row.status || ""
                          )}`}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {row.delivered_date || "—"}
                      </td>
                      <td className="max-w-[220px] whitespace-pre-wrap px-4 py-3 text-slate-600">
                        {row.comment || "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {row.updated_by}
                        <br />
                        {row.updated_at}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => openEdit(row)}
                            className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 transition hover:bg-slate-50"
                          >
                            Изменить
                          </button>
                          <button
                            onClick={() => removeRow(row.id)}
                            className="rounded-xl border border-rose-200 px-3 py-2 text-sm text-rose-600 transition hover:bg-rose-50"
                          >
                            Удалить
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {open && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-3xl rounded-3xl bg-white p-6 shadow-2xl">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-xl font-semibold text-slate-900">
                  {editingId ? "Редактировать заказ" : "Новый заказ"}
                </h2>
                <button
                  onClick={() => setOpen(false)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                >
                  Закрыть
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field
                  label="Артикул"
                  value={form.article}
                  onChange={(value) => setForm({ ...form, article: value })}
                />
                <Field
                  label="Наименование"
                  value={form.name}
                  onChange={(value) => setForm({ ...form, name: value })}
                />
                <Field
                  label="Количество"
                  value={form.quantity}
                  onChange={(value) => setForm({ ...form, quantity: value })}
                />
                <Field
                  label="Номер клиентского заказа"
                  value={form.clientOrder}
                  onChange={(value) => setForm({ ...form, clientOrder: value })}
                />
                <Field
                  label="Дата заказа"
                  type="date"
                  value={form.orderDate}
                  onChange={(value) => setForm({ ...form, orderDate: value })}
                />
                <Field
                  label="Плановая дата поставки"
                  type="date"
                  value={form.plannedDate}
                  onChange={(value) => setForm({ ...form, plannedDate: value })}
                />
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Статус поставки
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-slate-400"
                  >
                    {STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>
                <Field
                  label="Дата поставки"
                  type="date"
                  value={form.deliveredDate}
                  onChange={(value) => setForm({ ...form, deliveredDate: value })}
                />
                <div className="md:col-span-2">
                  <label className="mb-2 block text-sm font-medium text-slate-700">
                    Комментарий
                  </label>
                  <textarea
                    value={form.comment}
                    onChange={(e) => setForm({ ...form, comment: e.target.value })}
                    className="min-h-[100px] w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-slate-400"
                  />
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-2">
                <button
                  onClick={() => setOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Отмена
                </button>
                <button
                  onClick={saveForm}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                >
                  Сохранить
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ title, value }: { title: string; value: number }) {
  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <div className="text-sm text-slate-500">{title}</div>
      <div className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
        {value}
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-slate-400"
      />
    </div>
  );
}