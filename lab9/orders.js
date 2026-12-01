const API_TOKEN = '670307b2-e7c6-351b-8b00-f70419a78b45';
const API_BASE = 'https://web-basics-api-gagashaggy.msk1.amvera.tech/labs/api';

let allDishes = [];
let allOrders = [];
let orderToDeleteId = null;

// 1. Загрузка данных при старте
document.addEventListener('DOMContentLoaded', async () => {
    await loadDishes();
    await loadOrders();
    setupEventListeners();
});

// Загрузка всех блюд (нужно для расшифровки ID блюд в заказах)
async function loadDishes() {
    try {
        const res = await fetch(`${API_BASE}/dishes/my?api_key=${API_TOKEN}`);
        if (res.ok) allDishes = await res.json();
    } catch (e) { console.error("Ошибка загрузки блюд", e); }
}

// Загрузка всех заказов
async function loadOrders() {
    const container = document.getElementById('orders-list');
    try {
        const res = await fetch(`${API_BASE}/orders?api_key=${API_TOKEN}`);
        if (!res.ok) throw new Error('Ошибка загрузки заказов');
        
        allOrders = await res.json();
        
        // Сортировка по убыванию даты (сначала новые)
        allOrders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        
        renderOrders();
    } catch (e) {
        container.innerHTML = `<p style="text-align:center; color:red;">Не удалось загрузить историю заказов.</p>`;
    }
}

// Отрисовка списка
function renderOrders() {
    const container = document.getElementById('orders-list');
    container.innerHTML = '';

    if (allOrders.length === 0) {
        container.innerHTML = `<p style="text-align:center;">У вас пока нет заказов.</p>`;
        return;
    }

    allOrders.forEach((order, index) => {
        // Собираем названия блюд через запятую
        const dishNames = [
            order.soup_id, order.main_course_id, order.salad_id, order.drink_id, order.dessert_id
        ].map(id => {
            if (!id) return null;
            const dish = allDishes.find(d => d.id === id);
            return dish ? dish.name : null;
        }).filter(Boolean).join(', ');

        // Считаем общую стоимость
        const totalCost = [
            order.soup_id, order.main_course_id, order.salad_id, order.drink_id, order.dessert_id
        ].reduce((sum, id) => {
            if (!id) return sum;
            const dish = allDishes.find(d => d.id === id);
            return sum + (dish ? dish.price : 0);
        }, 0);

        // Форматируем время
        const date = new Date(order.created_at).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
        const deliveryTime = order.delivery_type === 'now' 
            ? 'Как можно скорее (с 7:00 до 23:00)' 
            : `К ${order.delivery_time}`;

        const item = document.createElement('div');
        item.className = 'order-item';
        item.innerHTML = `
            <div class="order-header">
                <span>Заказ №${index + 1} от ${date}</span>
                <span>${totalCost}₽</span>
            </div>
            <div class="order-body">
                <p class="order-dishes">Состав: ${dishNames || 'Блюда не выбраны'}</p>
                <p>Доставка: ${deliveryTime}</p>
            </div>
            <div class="order-actions">
                <button class="btn-view" data-id="${order.id}">Подробнее</button>
                <button class="btn-edit" data-id="${order.id}">Редактирование</button>
                <button class="btn-delete" data-id="${order.id}">Удаление</button>
            </div>
        `;
        container.appendChild(item);
    });
}

// 2. Обработчики кнопок
function setupEventListeners() {
    const list = document.getElementById('orders-list');
    
    list.addEventListener('click', (e) => {
        const id = parseInt(e.target.getAttribute('data-id'));
        if (!id) return;

        if (e.target.classList.contains('btn-view')) openViewModal(id);
        if (e.target.classList.contains('btn-edit')) openEditModal(id);
        if (e.target.classList.contains('btn-delete')) openDeleteModal(id);
    });

    // Обработка формы редактирования
    document.getElementById('edit-form').addEventListener('submit', handleEditSubmit);
    
    // Обработка кнопки "Да" при удалении
    document.getElementById('confirm-delete-btn').addEventListener('click', handleDeleteConfirm);

    // Показ/скрытие поля времени при редактировании
    document.querySelectorAll('input[name="edit-delivery_type"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            document.getElementById('edit-time-group').style.display = e.target.value === 'by_time' ? 'block' : 'none';
        });
    });
}

// 3. Модалка ПРОСМОТРА
function openViewModal(id) {
    const order = allOrders.find(o => o.id === id);
    if (!order) return;

    const dishNames = [order.soup_id, order.main_course_id, order.salad_id, order.drink_id, order.dessert_id]
        .map(dishId => {
            const dish = allDishes.find(d => d.id === dishId);
            return dish ? `${dish.name} (${dish.price}₽)` : null;
        }).filter(Boolean).join('<br>');

    const totalCost = [order.soup_id, order.main_course_id, order.salad_id, order.drink_id, order.dessert_id]
        .reduce((sum, dishId) => {
            const dish = allDishes.find(d => d.id === dishId);
            return sum + (dish ? dish.price : 0);
        }, 0);

    const date = new Date(order.created_at).toLocaleString('ru-RU');
    const delivery = order.delivery_type === 'now' ? 'Как можно скорее' : `К ${order.delivery_time}`;

    document.getElementById('view-content').innerHTML = `
        <p><strong>Дата оформления:</strong> ${date}</p>
        <h4>Доставка</h4>
        <p>Имя: ${order.full_name}</p>
        <p>Адрес: ${order.delivery_address}</p>
        <p>Время: ${delivery}</p>
        <p>Телефон: ${order.phone}</p>
        <p>Email: ${order.email}</p>
        <h4>Комментарий</h4>
        <p>${order.comment || 'Нет'}</p>
        <h4>Состав заказа</h4>
        <p>${dishNames || 'Блюда отсутствуют'}</p>
        <h4>Стоимость: ${totalCost}₽</h4>
    `;
    openModal('modal-view');
}

// 4. Модалка РЕДАКТИРОВАНИЯ
function openEditModal(id) {
    const order = allOrders.find(o => o.id === id);
    if (!order) return;

    document.getElementById('edit-id').value = order.id;
    document.getElementById('edit-name').value = order.full_name;
    document.getElementById('edit-address').value = order.delivery_address;
    document.getElementById('edit-phone').value = order.phone;
    document.getElementById('edit-email').value = order.email;
    document.getElementById('edit-comment').value = order.comment || '';

    // Радиокнопки
    const radioNow = document.querySelector('input[name="edit-delivery_type"][value="now"]');
    const radioTime = document.querySelector('input[name="edit-delivery_type"][value="by_time"]');
    
    if (order.delivery_type === 'now') {
        radioNow.checked = true;
        document.getElementById('edit-time-group').style.display = 'none';
    } else {
        radioTime.checked = true;
        document.getElementById('edit-time-group').style.display = 'block';
        document.getElementById('edit-time').value = order.delivery_time;
    }

    openModal('modal-edit');
}

async function handleEditSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('edit-id').value;
    
    const deliveryType = document.querySelector('input[name="edit-delivery_type"]:checked').value;
    
    const data = {
        full_name: document.getElementById('edit-name').value,
        delivery_address: document.getElementById('edit-address').value,
        phone: document.getElementById('edit-phone').value,
        email: document.getElementById('edit-email').value,
        comment: document.getElementById('edit-comment').value,
        delivery_type: deliveryType,
        delivery_time: deliveryType === 'by_time' ? document.getElementById('edit-time').value : null,
        subscribe: 0
    };

    try {
        const res = await fetch(`${API_BASE}/orders/${id}?api_key=${API_TOKEN}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        if (!res.ok) throw new Error();
        
        alert("Заказ успешно изменён");
        closeModal('modal-edit');
        await loadOrders(); // Обновляем список
    } catch (e) {
        alert("Не удалось сохранить изменения. Попробуйте позже.");
    }
}

// 5. Модалка УДАЛЕНИЯ
function openDeleteModal(id) {
    orderToDeleteId = id;
    openModal('modal-delete');
}

async function handleDeleteConfirm() {
    if (!orderToDeleteId) return;
    try {
        const res = await fetch(`${API_BASE}/orders/${orderToDeleteId}?api_key=${API_TOKEN}`, {
            method: 'DELETE'
        });

        if (!res.ok) throw new Error();
        
        alert("Заказ успешно удален");
        closeModal('modal-delete');
        await loadOrders(); // Обновляем список
    } catch (e) {
        alert("Не удалось удалить заказ. Попробуйте позже.");
    }
}

// Утилиты для работы с модалками
function openModal(id) { document.getElementById(id).classList.add('active'); }
function closeModal(id) { document.getElementById(id).classList.remove('active'); }
