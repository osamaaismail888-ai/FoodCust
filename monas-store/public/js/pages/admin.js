/** لوحة إدارة بسيطة — تعرض الطلبات وتغيّر حالتها (محمية بتوكن) */

import { api } from '../api.js';
import { money, esc, toast, icon, dateAr } from '../ui.js';

const TOKEN_KEY = 'ms-admin-token';

export async function adminPage(main) {
  const saved = sessionStorage.getItem(TOKEN_KEY) || '';

  main.innerHTML = `
    <section class="section container">
      <span class="eyebrow">داخلي</span>
      <h1>لوحة الطلبات</h1>
      <form class="panel" id="loginForm" style="max-width:460px;margin-top:1rem">
        <div class="field">
          <label for="a-token">توكن الإدارة (ADMIN_TOKEN)</label>
          <input class="input" id="a-token" type="password" value="${esc(saved)}" autocomplete="current-password">
        </div>
        <button class="btn btn--gold btn--block" type="submit">دخول</button>
      </form>
      <div id="adminBody" style="margin-top:1.6rem"></div>
    </section>`;

  const load = async (token) => {
    const host = document.getElementById('adminBody');
    host.innerHTML = '<div class="skeleton" style="height:220px"></div>';
    try {
      const data = await api.adminOrders(token);
      sessionStorage.setItem(TOKEN_KEY, token);
      document.getElementById('loginForm').style.display = 'none';
      paint(host, data, token, load);
    } catch (err) {
      host.innerHTML = `<div class="notice notice--error">${esc(err.message)}</div>`;
    }
  };

  main.querySelector('#loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    load(document.getElementById('a-token').value.trim());
  });

  if (saved) load(saved);
}

function paint(host, data, token, reload) {
  const { stats, orders, statuses } = data;

  host.innerHTML = `
    <div class="stat-grid">
      <div class="stat"><b>${stats.total}</b><span>إجمالي الطلبات</span></div>
      <div class="stat"><b>${stats.paid}</b><span>مدفوعة</span></div>
      <div class="stat"><b>${stats.pending}</b><span>في انتظار الدفع</span></div>
      <div class="stat"><b>${money(stats.revenue)}</b><span>إجمالي المحصّل</span></div>
    </div>

    ${!orders.length ? `<div class="notice">${icon('info')} لا توجد طلبات بعد.</div>` : `
    <div class="table-wrap">
      <table class="data">
        <thead>
          <tr>
            <th>الكود</th><th>التاريخ</th><th>العميلة</th><th>الموبايل</th>
            <th>المحافظة</th><th>الإجمالي</th><th>الدفع</th><th>الحالة</th>
          </tr>
        </thead>
        <tbody>
          ${orders.map((o) => `
            <tr>
              <td><b>${esc(o.code)}</b></td>
              <td>${dateAr(o.createdAt)}</td>
              <td>${esc(o.customer.name)}</td>
              <td dir="ltr">${esc(o.customer.phone)}</td>
              <td>${esc(o.customer.governorateName)}</td>
              <td><b>${money(o.summary.total)}</b></td>
              <td><span class="pill ${o.paymentStatus === 'paid' ? 'pill--paid' : 'pill--pending'}">
                ${o.paymentMethod === 'cod' ? 'عند الاستلام' : o.paymentStatus === 'paid' ? 'مدفوع' : 'غير مدفوع'}
              </span></td>
              <td>
                <select class="select" data-order="${esc(o.id)}" style="padding:.35rem 2rem .35rem .5rem;font-size:.84rem">
                  ${Object.entries(statuses).map(([k, label]) => `
                    <option value="${k}" ${o.status === k ? 'selected' : ''}>${esc(label)}</option>`).join('')}
                </select>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`}`;

  host.querySelectorAll('[data-order]').forEach((select) => {
    select.addEventListener('change', async () => {
      try {
        await api.adminSetStatus(token, select.dataset.order, select.value);
        toast('تم تحديث حالة الطلب', 'success');
        reload(token);
      } catch (err) {
        toast(err.message, 'error');
      }
    });
  });
}
