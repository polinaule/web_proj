const API_TOKEN = '670307b2-e7c6-351b-8b00-f70419a78b45';
const API_BASE = 'https://web-basics-api-gagashaggy.msk1.amvera.tech/labs/api';

let allDishes = [];
let allOrders = [];
let orderToDeleteId = null;

// Запускаем загрузку данных при открытии страницы
document.addEventListener('DOMContentLoaded', async () => {
    await loadDishes();
    await loadOrders();
    setupEventListeners();
});

// 1. Получаем список всех блюд (нужен для перевода ID в названия)
async function loadDishes() {
    try {
        const res = await fetch(`${API_BASE}/dishes/my?api_key=${API_TOKEN}`);
        if (res.ok) {
            allDishes = await res.json();
            // Тот же фикс: присваиваем ID
            allDishes.forEach((dish, index) => {
                if (dish.id === null || dish.id === undefined) dish.id = index + 1; 
            });
        }
    } catch (e) { console.error("Ошибка загрузки блюд", e); }
}

// 2. Получаем историю заказов (GET-запрос)
async function loadOrders() {
    const container = document.getElementById('orders-list');
    try {
        const res = await fetch(`${API_BASE}/orders?api_key=${API_TOKEN}`);
        if (!res.ok) throw new Error(`Ошибка сервера: ${res.status}`);
        
        allOrders = await res.json();
        // Сортируем по убыванию даты (сначала новые)
        allOrders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        renderOrders();
    } catch (e) {
        console.error("Ошибка загрузки заказов:", e);
        container.innerHTML = `<p style="text-align:center; color:red;">Не удалось загрузить историю: ${e.message}</p>`;
    }
}

// 3. Отрисовка карточек заказов
function renderOrders() {
    const container = document.getElementById('orders-list');
    container.innerHTML = '';

    if (allOrders.length === 0) {
        container.innerHTML = `<p style="text-align:center;">У вас пока нет заказов.</p>`;
        return;
    }

    allOrders.forEach((order, index) => {
        // Расшифровываем ID блюд в названия для отображения
        const dishNames = [order.soup_id, order.main_course_id, order.salad_id, order.drink_id, order.dessert_id]
            .map(id => {
                if (!id) return null;
                const dish = allDishes.find(d => d.id === id);
                return dish ? dish.name : null;
            }).filter(Boolean).join(', ');

        // Считаем общую стоимость заказа
        const totalCost = [order.soup_id, order.main_course_id, order.salad_id, order.drink_id, order.dessert_id]
            .reduce((sum, id) => {
                if (!id) return sum;
                const dish = allDishes.find(d => d.id === id);
                return sum + (dish ? dish.price : 0);
            }, 0);

        let dateStr = order.created_at;
        
        if (typeof dateStr === 'string' && !dateStr.includes('Z') && !dateStr.includes('+')) {
            dateStr = dateStr.replace(' ', 'T') + 'Z'; 
        }

        const date = new Date(dateStr).toLocaleString('ru-RU', { 
            day: '2-digit', 
            month: '2-digit', 
            year: 'numeric', 
            hour: '2-digit', 
            minute: '2-digit', 
            timeZone: 'Europe/Moscow' 
        }).replace(',', ' в');
        const deliveryTime = order.delivery_type === 'now' ? 'Как можно скорее' : `К ${order.delivery_time}`;

        // Создаем DOM-элемент карточки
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

// 4. Навешиваем обработчики на кнопки
function setupEventListeners() {
    const list = document.getElementById('orders-list');
    // Делегирование событий: один обработчик на весь список
    list.addEventListener('click', (e) => {
        const id = parseInt(e.target.getAttribute('data-id'));
        if (!id) return;

        if (e.target.classList.contains('btn-view')) openViewModal(id);
        if (e.target.classList.contains('btn-edit')) openEditModal(id);
        if (e.target.classList.contains('btn-delete')) openDeleteModal(id);
    });

    // Обработчик формы редактирования
    document.getElementById('edit-form').addEventListener('submit', handleEditSubmit);
    // Обработчик кнопки "Да" при удалении
    document.getElementById('confirm-delete-btn').addEventListener('click', handleDeleteConfirm);

    document.querySelectorAll('input[name="edit-delivery_type"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            document.getElementById('edit-time-group').style.display = e.target.value === 'by_time' ? 'block' : 'none';
        });
    });
}

// Всплывающее окно для просмотра заказа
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

        let dateStr = order.created_at;
        
        if (typeof dateStr === 'string' && !dateStr.includes('Z') && !dateStr.includes('+')) {
            dateStr = dateStr.replace(' ', 'T') + 'Z'; 
        }
        
        const date = new Date(dateStr).toLocaleString('ru-RU', { 
            day: '2-digit', 
            month: '2-digit', 
            year: 'numeric', 
            hour: '2-digit', 
            minute: '2-digit', 
            timeZone: 'Europe/Moscow' 
        }).replace(',', ' в');
    const delivery = order.delivery_type === 'now' ? 'Как можно скорее' : `К ${order.delivery_time}`;

    document.getElementById('view-content').innerHTML = `
        <p><strong>Дата:</strong> ${date}</p>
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

// Всплывающее окно для редактирования
function openEditModal(id) {
    const order = allOrders.find(o => o.id === id);
    if (!order) return;

    document.getElementById('edit-id').value = order.id;
    document.getElementById('edit-name').value = order.full_name;
    document.getElementById('edit-address').value = order.delivery_address;
    document.getElementById('edit-phone').value = order.phone;
    document.getElementById('edit-email').value = order.email;
    document.getElementById('edit-comment').value = order.comment || '';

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

// 7. Отправка формы редактирования на сервер (PUT-запрос)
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
        // PUT-запрос на сервер с JSON
        const res = await fetch(`${API_BASE}/orders/${id}?api_key=${API_TOKEN}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        if (!res.ok) throw new Error('Ошибка сохранения');
        
        alert("Заказ успешно изменён");
        closeModal('modal-edit');
        await loadOrders(); // Перезагружаем список, чтобы увидеть изменения
    } catch (e) {
        alert("Не удалось сохранить изменения. Попробуйте позже.");
    }
}

// Всплывающее окно удаления
function openDeleteModal(id) {
    orderToDeleteId = id;
    openModal('modal-delete');
}

// 9. Подтверждение удаления (DELETE-запрос)
async function handleDeleteConfirm() {
    if (!orderToDeleteId) return;
    try {
        const res = await fetch(`${API_BASE}/orders/${orderToDeleteId}?api_key=${API_TOKEN}`, {
            method: 'DELETE'
        });

        if (!res.ok) throw new Error('Ошибка удаления');
        
        alert("Заказ успешно удален");
        closeModal('modal-delete');
        await loadOrders();
    } catch (e) {
        alert("Не удалось удалить заказ. Попробуйте позже.");
    }
}

// Утилиты для работы с CSS-классами модальных окон
function openModal(id) { document.getElementById(id).classList.add('active'); }
function closeModal(id) { document.getElementById(id).classList.remove('active'); }
