# 💒 Wedding Venue Selector
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-brightgreen)](https://halukcansarioz.github.io/Wedding-Venue-Selector/)

*(Interactive Wedding Venue Scoring, Cost Analysis & Comparison Web Application)*

An interactive, client-side web application designed to help couples score, compare, and track candidate wedding venues based on budget, guest count, hidden VAT/service costs, deposit rates, capacity, and personal priority weights.

---

## 📚 Table of Contents

- [About the Project](#about-the-project)
- [Features](#features)
- [Technologies Used](#technologies-used)
- [Installation & Usage](#installation--usage)
- [Project Structure](#project-structure)
- [License](#license)
- [Contact](#contact)

---

## About the Project

Choosing a wedding venue involves balancing many factors beyond the base price per guest—such as +20% VAT, service fees, extra charges, deposit ratios, capacity, and qualitative criteria like atmosphere or rain backup plans. **Wedding Venue Selector** brings all of these variables into a single interactive dashboard so you can evaluate venues objectively and compare top contenders side by side.

- **Developer:** Haluk Can SARIÖZ
- **Deployment:** Hosted via GitHub Pages (`main` branch, `/ (root)`)

---

## Features

- **Weighted Compatibility Score (1–5):** Dynamically adjust personal priority weights for budget fit, atmosphere, catering, location, rain backup plan, sound flexibility, and service quality.
- **True Cost & VAT/Service Calculation:** Calculate the real total cost and true per-guest cost by factoring in per-person menu pricing, fixed venue rental, extras, +20% VAT, and service fees.
- **Side-by-Side Comparison & Charts:** Compare up to 3 venues simultaneously with a radar score chart and a stacked cost breakdown chart.
- **Interview Pipeline & Tour Checklist:** Track venue statuses (To Contact, Visited, Quote Received, Optioned, Eliminated) alongside an interactive venue tour checklist.
- **Data Persistence & Sharing:** Automatic browser storage (`localStorage`), JSON export/import, WhatsApp/message summary copy, and print/PDF support.

---

## Technologies Used

- **HTML5** — Semantic page structure (`index.html`)
- **CSS3** — Responsive layout and print/PDF styling (`css/`)
- **JavaScript (ES6+)** — Weighted scoring engine, cost calculations, interactive charts, and `localStorage` persistence (`js/`)
- **GitHub Pages** — Static site hosting

---

## Installation & Usage

### Run Locally

1. Clone the repository (`halukcansarioz/Wedding-Venue-Selector`) to your local machine.
2. Open `index.html` directly in your browser or serve it with a local static server.

### Deploy with GitHub Pages

1. Upload or push the files to the root of the `main` branch.
2. Go to **Settings → Pages** and select **Deploy from a branch → `main` → `/ (root)`**.

---

## Project Structure

```text
Wedding-Venue-Selector/
├── assets/          # Static media and icon assets
├── css/             # Stylesheets
├── js/              # Application logic, scoring, charts, and storage
├── index.html       # Main application entry point
├── LICENSE          # MIT License
└── README.md        # Project documentation
```

---

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

## Contact

- **GitHub:** [@halukcansarioz](https://github.com/halukcansarioz)
- **Portfolio:** [halukcansarioz.github.io](https://halukcansarioz.github.io)
