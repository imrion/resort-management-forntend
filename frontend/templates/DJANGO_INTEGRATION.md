# Django integration notes

`templates/` contains Django-renderable copies of the existing HTML demo pages. The original `pages/` files are kept as static previews. These templates use `{% load static %}`, Django `{% static %}` references, named `{% url %}` links, and active `{% csrf_token %}` tags on POST forms. Prototype `data-demo` success simulation was removed from the template copies.

## Configure Django

Add this frontend template directory to `TEMPLATES[0]["DIRS"]` in the backend settings (adjust the path relative to the backend project):

```python
TEMPLATES = [
    {
        # Keep the backend's existing BACKEND, APP_DIRS and OPTIONS values.
        "DIRS": [BASE_DIR / "frontend" / "templates"],
    },
]
```

Set `STATICFILES_DIRS` to the frontend `static/` directory, while keeping Django's `django.contrib.staticfiles` installed:

```python
STATICFILES_DIRS = [BASE_DIR / "frontend" / "static"]
```

## URL name contract used by templates

Create these named URL patterns, or update the `{% url %}` tags to match the backend's existing names:

| Page | URL name |
| --- | --- |
| Home | `home` |
| Room listing | `room_list` |
| Room details | `room_detail` (reads `?room=<room id>`) |
| Food menu | `food_menu` |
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

The templates are still demo screens: room/menu/table values are sample HTML, not model loops, and POSTs need Django views to validate, save, and return messages. Connect each form to its view and replace sample rows with context from the backend before using this as a live booking flow. Admin row actions also need object IDs and action-specific endpoints from the backend.

## Guest portal integration points

This frontend includes static previews in `pages/` and Django templates in `templates/`. The new route names below are a URL-name contract only: this frontend repository does not contain Django `urls.py` or view code. Add those patterns and authenticated, guest-scoped views in the backend, or update the template tags to its existing names. No backend endpoints, models, authentication flow, or approval logic were added here.

Set the backend's successful guest login destination to the guest dashboard route using its existing login configuration/view. Role-aware routing should continue to send administrators to the admin dashboard. This cannot be configured in this frontend-only repository.

`guest_profile` is a navigation integration point; there is no profile page in this frontend. Update My Profile to the backend's existing profile view if one exists; do not expose another account's data.

Food basket submission and service request confirmation currently save a clearly labeled browser-only preview. To make them operational, add authenticated POST views that validate availability and ownership, save request records, enforce the non-cancellation rule on the server, and return order history to the guest. Connect those records to the admin guest request page with role-protected detail and accept/reject actions. Approval must remain separate from department fulfillment.

Populate the guest bill from the current stay's folio only. Backend support is needed for stay association, line-item dates and amounts, payment history, paid amount, and remaining balance; this frontend does not create or change charges.
