# College Event Registration Portal

## Project Overview
The College Event Registration Portal is a web-based application developed to simplify college event management and student registrations.

Students can explore events, select seats, register for events, and view their tickets. Organisers can create and manage events and view registered participants.

## Features

### Student
- Student registration and login
- Browse available events
- Search events by name, category, description and venue
- Filter events by category
- Select seats for events
- Register for events
- View registration tickets
- Prevent duplicate registrations

### Organiser
- Organiser login
- Create new events
- View and manage events
- View registered participants
- Delete events

## Technologies Used
- **Frontend:** HTML, CSS, JavaScript
- **Backend:** Python, Flask
- **Database:** MySQL
- **Tools:** Visual Studio Code, MySQL Workbench, Git and GitHub

## Project Structure
```text
College-Event-Registration-Portal/
│
├── backend/
│   └── database.py
│
├── app.py
├── create_organiser.py
├── index.html
├── script.js
├── style.css
├── requirements.txt
├── .env.example
└── .gitignore
```

## Installation and Setup

1. Clone this repository:
```bash
git clone https://github.com/Prathima1506/College-Event-Registration-Portal.git
```

2. Open the project folder.

3. Install the required packages:
```bash
pip install -r requirements.txt
```

4. Create a `.env` file using `.env.example` as a reference and configure your MySQL database credentials and secret key.

5. Make sure MySQL Server is running and the `college_events` database is available.

6. Run the application:
```bash
python app.py
```

7. Open your browser and visit:
```text
http://127.0.0.1:5000/
```

## Project Status
Completed – College Full Stack Development Project.

## Author
Developed as a college academic project.
