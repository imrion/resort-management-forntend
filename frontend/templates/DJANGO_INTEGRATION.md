# Django integration notes

`templates/` contains Django-renderable copies of the existing HTML demo pages. The standalone previews in `pages/` remain unchanged. Leaf page filenames remain at the template root to preserve the existing integration contract and avoid unnecessary route/template lookup changes. Shared layouts and partials live in `public/`, `guest/`, `admin/`, and `components/` subdirectories.

Templates use inheritance from `base.html`, named `{% url %}` links, `{% static %}` asset paths, and CSRF tokens on POST forms. Existing `data-demo` forms remain browser previews; they do not persist to a database. `forms.js` continues to intercept only forms marked with `data-demo`; remove that marker when a form is connected to a real Django POST view.

## Configure Django

Add this frontend template directory to `TEMPLATES[0]["DIRS"]` in backend settings:

```python
TEMPLATES = [
    {
        # Keep the backend's existing BACKEND, APP_DIRS and OPTIONS values.
        "DIRS": [BASE_DIR / "frontend" / "templates"],
    },
]
```

Set `STATICFILES_DIRS` to the frontend `static/` directory and keep `django.contrib.staticfiles` installed:

```python
STATICFILES_DIRS = [BASE_DIR / "frontend" / "static"]
```

The reusable sidebar partials use `request.resolver_match.url_name` for active navigation. Enable Django's request context processor in the template backend context processors.

## Template layout

- `base.html`: document head, common fonts/CSS, loader, and common JavaScript.
- `public/customer_base.html`: public navbar, content, footer.
- `guest/guest_base.html`: guest sidebar, topbar, and content shell.
- `admin/admin_base.html`: admin sidebar, topbar, and content shell.
- `components/`: shared navbar, footer, guest sidebar, and admin sidebar.
- Root level leaf templates extend the relevant layout; filenames are retained for compatibility.

Page-specific styles and scripts load through `page_css` and `extra_js` blocks. Public dining remains `food-menu.html` / `food_menu`; authenticated food ordering uses `guest-food-order.html` / `guest_food_order`.

## URL name contract used by templates

Create these named URL patterns, or adapt the template tags to the backend's existing names:

| Page | URL name |
| --- | --- |
| Home | `home` |
| Room listing | `room_list` |
| Room details | `room_detail` (reads `?room=<room id>`) |
| Public food menu | `food_menu` |
| Guest food ordering | `guest_food_order` **(new proposed contract; backend route/view still required)** |
| Booking form / POST | `booking_create` |
| My bookings | `my_bookings` |
| Bill details | `bill_detail` |
| Login / register / logout | `login`, `register`, `logout` |
| Admin dashboard | `admin_dashboard` |
| Admin room list / form | `admin_room_list`, `admin_room_form` |
| Admin food list / form | `admin_food_list`, `admin_food_form` |
| Admin service list / form | `admin_service_list`, `admin_service_form` |
| Admin booking list / details | `admin_booking_list`, `admin_booking_detail` |
| Admin bills / customers | `admin_bill_list`, `admin_customer_list` |
| Guest dashboard | `guest_dashboard` |
| Guest services / orders / profile | `guest_services`, `guest_orders`, `guest_profile` |
| Admin guest requests | `admin_guest_requests` |

No Django `urls.py`, views, authentication logic, or backend project are present in this frontend repository. The `guest_food_order` name is a documented integration contract, not a working backend route until added server-side. The guest profile URL is also only a navigation integration point; there is no profile page here.

## Backend integration requirements

The templates remain demo screens: sample menu/table values are HTML, not model loops. Connect forms to views that validate and persist requests; replace samples with scoped backend context before live use. Admin row actions need object IDs and action-specific endpoints. Protect admin routes and scope guest bookings, orders, services, and billing data to the authenticated guest.

Configure successful guest login to land on the guest dashboard through the backend's existing login flow; retain role-aware admin routing. The guest food order basket currently stores a browser-only preview. Add an authenticated guest-scoped POST view that validates availability and ownership, enforces the non-cancellation rule server-side, records order history, and exposes it to role-protected admin request management. Approval and department fulfillment must remain distinct. Do not infer payment or refund behavior from the frontend.

Service requests require equivalent authenticated POST and guest-scoped history views. Populate the guest bill from the current stay's folio, including line-item dates and amounts, payment history, paid amount, and remaining balance. This frontend does not create or alter charges.

Phase 2 made no backend URL, view, model, authentication, or approval changes.
