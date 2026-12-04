document.addEventListener('DOMContentLoaded', async () => {
    const API_TOKEN = '670307b2-e7c6-351b-8b00-f70419a78b45';
    const API_URL = `https://web-basics-api-gagashaggy.msk1.amvera.tech/labs/api/dishes/my?api_key=${API_TOKEN}`;
    const ORDER_URL = `https://web-basics-api-gagashaggy.msk1.amvera.tech/labs/api/orders?api_key=${API_TOKEN}`;

    const orderContents = document.getElementById('order-contents');
    let allDishes = [];

    try {
        const response = await fetch(API_URL);
        if (!response.ok) throw new Error('Ошибка сервера');
        allDishes = await response.json();
        
        // ФИКС БАГА API: Если сервер не присвоил ID (null), присваиваем сами
        allDishes.forEach((dish, index) => {
            if (dish.id === null || dish.id === undefined) {
                dish.id = index + 1; 
            }
        });
        
    } catch (e) {
        orderContents.innerHTML = `<p style="color:red; text-align:center; grid-column: 1/-1;">Не удалось загрузить данные.</p>`;
        return;
    }

    let cart = JSON.parse(localStorage.getItem('lunchbox_cart')) || {
        soup: null, main_course: null, salad: null, drink: null, dessert: null
    };

    function renderOrder() {
        orderContents.innerHTML = '';
        let hasItems = false;

        Object.keys(cart).forEach(category => {
            const dishId = cart[category];
            if (!dishId) return;

            const dish = allDishes.find(d => d.keyword === dishId);
            if (!dish) return;

            hasItems = true;
            const card = document.createElement('div');
            card.className = 'dish-card';
            card.innerHTML = `
                <img src="${dish.image}" alt="${dish.name}" onerror="this.src='https://placehold.co/400x400?text=Нет+фото';">
                <p class="price">${dish.price}₽</p>
                <p class="name">${dish.name}</p>
                <p class="weight">${dish.count}</p>
                <button type="button" class="remove-btn" data-category="${category}" style="background:#f1eee9; color:#b03f35; border:1px solid #b03f35; font-weight:700;">Удалить</button>
            `;
            orderContents.appendChild(card);
        });

        if (!hasItems) {
            orderContents.innerHTML = `<div style="grid-column: 1/-1; text-align:center; padding: 40px; background:#fff; border-radius:20px;">
                <p>Ничего не выбрано. <a href="order.html" style="color: #b03f35;">Перейдите на страницу Собрать ланч</a>.</p>
            </div>`;
        }
        updateFormSummary();
    }

    function updateFormSummary() {
        let total = 0;
        const summaryMap = {
            soup: { id: 'summary-soup', text: 'Не выбран' },
            main_course: { id: 'summary-main', text: 'Не выбрано' },
            salad: { id: 'summary-salad', text: 'Не выбран' },
            drink: { id: 'summary-drink', text: 'Не выбран' },
            dessert: { id: 'summary-dessert', text: 'Не выбран' }
        };

        Object.keys(summaryMap).forEach(category => {
            const dishId = cart[category];
            const el = document.getElementById(summaryMap[category].id);
            
            if (dishId) {
                const dish = allDishes.find(d => d.keyword === dishId);
                if (dish) {
                    el.textContent = `${dish.name} ${dish.price}₽`;
                    total += dish.price;
                }
            } else {
                el.textContent = summaryMap[category].text;
            }
        });
        document.getElementById('summary-price').textContent = `${total}₽`;
    }

    orderContents.addEventListener('click', (e) => {
        if (e.target.classList.contains('remove-btn')) {
            const category = e.target.getAttribute('data-category');
            cart[category] = null;
            localStorage.setItem('lunchbox_cart', JSON.stringify(cart));
            renderOrder();
        }
    });

    const form = document.getElementById('checkout-form');
    const deliveryTypeInputs = document.querySelectorAll('input[name="delivery_type"]');
    const deliveryTimeInput = document.getElementById('delivery_time');
    
    deliveryTypeInputs.forEach(input => {
        input.addEventListener('change', () => {
            if (document.getElementById('asap').checked) {
                deliveryTimeInput.value = '';
                deliveryTimeInput.required = false;
            } else {
                deliveryTimeInput.required = true;
            }
        });
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        // Валидация комбо
        const hasSoup = !!cart.soup, hasMain = !!cart.main_course, hasSalad = !!cart.salad, hasDrink = !!cart.drink;
        let errorMsg = null;
        if (!hasSoup && !hasMain && !hasSalad && !hasDrink && !cart.dessert) errorMsg = "Ничего не выбрано.";
        else if (hasSoup && !hasMain && !hasSalad) errorMsg = "Выберите главное блюдо/салат/стартер";
        else if (!hasSoup && !hasMain && hasSalad) errorMsg = "Выберите суп или главное блюдо";
        else if ((hasSoup || hasMain || hasSalad) && !hasDrink) errorMsg = "Выберите напиток";
        else if (!hasSoup && !hasMain && !hasSalad) errorMsg = "Выберите главное блюдо";

        if (errorMsg) { alert(errorMsg); return; }

        const formData = new FormData(form);
        
        const data = {
            full_name: formData.get('full_name'),
            email: formData.get('email'),
            phone: formData.get('phone'),
            delivery_address: formData.get('delivery_address'),
            delivery_type: formData.get('delivery_type'),
            comment: formData.get('comment') || "",
            subscribe: 0
        };

        // Отправляем наши "починенные" ID
        if (cart.soup) data.soup_id = allDishes.find(d => d.keyword === cart.soup).id;
        if (cart.main_course) data.main_course_id = allDishes.find(d => d.keyword === cart.main_course).id;
        if (cart.salad) data.salad_id = allDishes.find(d => d.keyword === cart.salad).id;
        if (cart.drink) data.drink_id = allDishes.find(d => d.keyword === cart.drink).id;
        if (cart.dessert) data.dessert_id = allDishes.find(d => d.keyword === cart.dessert).id;

        if (data.delivery_type === 'by_time') data.delivery_time = formData.get('delivery_time');

        try {
            const response = await fetch(ORDER_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });

            if (!response.ok) {
                // Читаем ответ сервера, чтобы показать точную ошибку
                const errData = await response.json();
                throw new Error(errData.error || errData.detail || `Ошибка ${response.status}`);
            }

            alert("Заказ успешно оформлен!");
            localStorage.removeItem('lunchbox_cart');
            window.location.href = 'orders.html'; // Переходим к заказам

        } catch (error) {
            console.error(error);
            alert(`Не удалось оформить заказ: ${error.message}`);
        }
    });

    renderOrder();
});
