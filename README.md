# Luxury Stays

Luxury Stays is a Web Programming coursework project for browsing fictional hotels, making demonstration reservations, and maintaining the hotel catalog. The site has 13 pages, Light and Dark themes, and 18 seeded hotels. It uses HTML5, CSS3 and vanilla JavaScript with Fetch in the browser, and Node.js, Express, MongoDB and Mongoose on the backend.

## Team members and contributions

The table records assigned responsibilities. The team should confirm individual contributions before describing them as completed work.

| Full name | Student ID | Assigned responsibility |
| --- | --- | --- |
| Mark Samy Sabry | 2403244970 | Backend setup, Express server, and database connection |
| Mazen Khaled Anwar | 2403245696 | Mongoose models, hotel dataset, and database seeding |
| Youssef Hytham Mohamed | 2403249968 | Hotel REST API and CRUD operations |
| Ahmed Said Gharib | 2406245531 | Home page, Figma design, responsive layout, and theme switching |
| Mostafa Salah Eldin Sabry | 2402241166 | Explore page, hotel details, search, filtering, and API integration |
| Mohamed Khamis Abdellatif | 2406246557 | Hotel management page, form validation, and CRUD integration |
| Marven Albear Abrahim | 2406242418 | Booking system, reservation API, confirmation, modification, and cancellation |

## Install and run

Install [Node.js 22 or newer](https://nodejs.org/en/download) with npm and [MongoDB Community Server](https://www.mongodb.com/docs/manual/installation/). Start MongoDB locally on port 27017. On Windows, install MongoDB as a service and check it with `Get-Service MongoDB` in PowerShell. Use an elevated shell to run `Start-Service MongoDB` if needed.

From the project root in PowerShell:

```powershell
cd backend
Copy-Item .env.example .env
npm install
npm run seed
npm run dev
```

On macOS or Linux, use `cp .env.example .env` in place of `Copy-Item`. Open [http://127.0.0.1:3000/](http://127.0.0.1:3000/). Visit [the health endpoint](http://127.0.0.1:3000/api/health) to check the connection. Internet access is needed to install dependencies. The local demonstration uses bundled assets and makes same-origin requests.

| Environment variable | Default |
| --- | --- |
| `PORT` | `3000` |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/luxury_stays` |

Edit your local `backend/.env` if you need another port or database. The seed refreshes its own demo hotels and preserves reservations and unrelated hotels.

## Project structure

| Path | Purpose |
| --- | --- |
| `frontend/` | Home, supporting pages, CSS, JavaScript, and local images, icons and fonts. |
| `backend/server.js` | Express routes, MongoDB startup and static hosting. |
| `backend/models/` | Hotel and Reservation schemas. |
| `backend/data.js`, `backend/seed.js` | Fictional hotel records and repeatable database seed. |
| `docs/screenshots/stage6/` | Current Light and Dark page captures. |

## API routes

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Check the connection to MongoDB. |
| GET | `/api/hotels` | List hotels. Optional filters are `destination`, `country`, `propertyType`, `minRating`, `minPrice`, `maxPrice`, and `showcase=true`. |
| GET | `/api/hotels/:id` | Get a hotel by its stable slug or ObjectId. |
| POST | `/api/hotels` | Create a hotel. |
| PUT | `/api/hotels/:id` | Update a hotel. |
| DELETE | `/api/hotels/:id` | Delete a hotel without linked reservations. |
| GET | `/api/reservations` | List the reservation accessible to the supplied checkout key. |
| GET | `/api/reservations/:id` | Read a reservation by its ObjectId and checkout key. |
| POST | `/api/reservations` | Validate, price and create a reservation, or return the existing booking on retry. |
| PUT | `/api/reservations/:id` | Modify or cancel an upcoming reservation. |

Reservation requests require the private UUID in the `X-Checkout-Attempt` header. The display reference and the ObjectId are separate from that key.

## Demonstrate the project

1. Open **Explore Hotels** and search by destination. Open a hotel, choose valid future dates and a room, and continue to checkout.
2. Use **Fill demo guest details**, choose a demo payment option, accept the terms, and confirm. Open **My Reservations** to modify or cancel the booking.
3. Use **Use quick demo account** on the login page to show the browser-local profile and account-scoped reservations. A guest booking can be linked in the same browser.
4. Open **Manage Hotels** from the Explore footer. Add a fictional test hotel, edit its price, verify the new price in Explore, and delete the test hotel.

## Screenshots

| Page | Light | Dark |
| --- | --- | --- |
| Home | [Light](docs/screenshots/stage6/home-light.png) | [Dark](docs/screenshots/stage6/home-dark.png) |
| Explore Hotels | [Light](docs/screenshots/stage6/explore-light.jpg) | [Dark](docs/screenshots/stage6/explore-dark.jpg) |
| Hotel Details | [Light](docs/screenshots/stage6/hotel-light.jpg) | [Dark](docs/screenshots/stage6/hotel-dark.jpg) |
| Manage Hotels | [Light](docs/screenshots/stage6/manage-light.jpg) | [Dark](docs/screenshots/stage6/manage-dark.jpg) |
| Booking Confirmation | [Light](docs/screenshots/stage6/confirmation-light.png) | [Dark](docs/screenshots/stage6/confirmation-dark.png) |

## Coursework limits

The server binds to the local machine. Accounts, favorites and support requests stay in browser storage. MongoDB stores current bookings, while access depends on the private key retained in the original browser. Earlier browser-only bookings are not imported. Hotel management has no production administrator authentication, and checkout performs no actual payment, refund or email delivery.
