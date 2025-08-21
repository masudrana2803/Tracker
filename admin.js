const ADMIN_USERNAME = "admin";
const loggedInUser = localStorage.getItem("loggedInUser");

// Check if user is admin
if (loggedInUser !== ADMIN_USERNAME) {
    alert("Access denied. Admin privileges required.");
    window.location.href = "login.html";
}

// Get all users from localStorage
function getAllUsers() {
    const users = JSON.parse(localStorage.getItem("users")) || {};
    const blockedUsers = JSON.parse(localStorage.getItem("blockedUsers") || "[]");
    
    const userList = {};
    
    // Add users from the main user list
    for (let username in users) {
        userList[username] = {
            username: username,
            records: JSON.parse(localStorage.getItem(`records_${username}`) || "[]"),
            blocked: blockedUsers.includes(username),
            lastLogin: localStorage.getItem(`lastLogin_${username}`) || "Never"
        };
    }
    
    return userList;
}

// Update dashboard statistics
function updateDashboard() {
    const users = getAllUsers();
    const userList = Object.values(users);
    
    // Update stats
    document.getElementById("totalUsers").textContent = userList.length;
    document.getElementById("activeUsers").textContent = userList.filter(u => !u.blocked).length;
    document.getElementById("blockedUsers").textContent = userList.filter(u => u.blocked).length;
    document.getElementById("totalRecords").textContent = userList.reduce((sum, user) => sum + user.records.length, 0);
    
    // Update recent activity
    const activity = JSON.parse(localStorage.getItem("adminActivity") || "[]");
    const tbody = document.querySelector("#recentActivityTable tbody");
    tbody.innerHTML = "";
    
    activity.slice(-10).reverse().forEach(item => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${item.user}</td>
            <td>${item.action}</td>
            <td>${item.details}</td>
            <td>${new Date(item.timestamp).toLocaleString()}</td>
        `;
        tbody.appendChild(tr);
    });
}

// Update user management table
function updateUserTable() {
    const users = getAllUsers();
    const tbody = document.querySelector("#userTable tbody");
    tbody.innerHTML = "";
    
    Object.values(users).forEach(user => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${user.username}</td>
            <td>${user.blocked ? '<span style="color:red">Blocked</span>' : '<span style="color:green">Active</span>'}</td>
            <td>${user.records.length}</td>
            <td>${user.lastLogin}</td>
            <td>
                ${user.username !== ADMIN_USERNAME ? `
                <button class="action-btn view-btn" data-user="${user.username}">View Data</button>
                ${user.blocked ? 
                    `<button class="action-btn block-btn" data-user="${user.username}" data-action="unblock">Unblock</button>` : 
                    `<button class="action-btn block-btn" data-user="${user.username}" data-action="block">Block</button>`
                }
                <button class="action-btn delete-btn" data-user="${user.username}">Delete User</button>
                ` : ''}
            </td>
        `;
        tbody.appendChild(tr);
    });
    
    // Add event listeners
    document.querySelectorAll(".view-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const user = btn.dataset.user;
            viewUserData(user);
        });
    });
    
    document.querySelectorAll(".block-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const user = btn.dataset.user;
            const action = btn.dataset.action;
            toggleUserBlock(user, action === "block");
        });
    });
    
    document.querySelectorAll(".delete-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const user = btn.dataset.user;
            deleteUser(user);
        });
    });
}

// View user data
function viewUserData(username) {
    // Switch to all data tab and filter by user
    document.querySelectorAll(".admin-nav button").forEach(btn => {
        btn.classList.remove("active");
        if (btn.dataset.section === "allData") {
            btn.classList.add("active");
        }
    });
    
    document.querySelectorAll(".admin-section").forEach(section => {
        section.classList.remove("active");
        if (section.id === "allData") {
            section.classList.add("active");
        }
    });
    
    document.getElementById("userFilter").value = username;
    updateAllDataTable();
}

// Toggle user block status
function toggleUserBlock(username, block) {
    if (!confirm(`Are you sure you want to ${block ? 'block' : 'unblock'} user "${username}"?`)) {
        return;
    }
    
    let blockedUsers = JSON.parse(localStorage.getItem("blockedUsers") || "[]");
    
    if (block) {
        if (!blockedUsers.includes(username)) {
            blockedUsers.push(username);
        }
    } else {
        blockedUsers = blockedUsers.filter(u => u !== username);
    }
    
    localStorage.setItem("blockedUsers", JSON.stringify(blockedUsers));
    
    // Log activity
    logActivity("SYSTEM", `${block ? 'Blocked' : 'Unblocked'} user`, `Username: ${username}`);
    
    updateUserTable();
    updateDashboard();
    alert(`User ${username} has been ${block ? 'blocked' : 'unblocked'} successfully.`);
}

// Delete user
function deleteUser(username) {
    if (!confirm(`Are you sure you want to delete user "${username}" and all their data? This action cannot be undone.`)) {
        return;
    }
    
    // Remove user credentials
    const users = JSON.parse(localStorage.getItem("users") || "{}");
    delete users[username];
    localStorage.setItem("users", JSON.stringify(users));
    
    // Remove user records
    localStorage.removeItem(`records_${username}`);
    
    // Remove from blocked users if present
    let blockedUsers = JSON.parse(localStorage.getItem("blockedUsers") || "[]");
    blockedUsers = blockedUsers.filter(u => u !== username);
    localStorage.setItem("blockedUsers", JSON.stringify(blockedUsers));
    
    // Log activity
    logActivity("SYSTEM", "Deleted user", `Username: ${username}`);
    
    updateUserTable();
    updateDashboard();
    alert(`User ${username} has been deleted successfully.`);
}

// Update all data table
function updateAllDataTable() {
    const users = getAllUsers();
    const filter = document.getElementById("userFilter").value;
    const tbody = document.querySelector("#allDataTable tbody");
    tbody.innerHTML = "";
    
    // Update user filter options
    const userFilter = document.getElementById("userFilter");
    userFilter.innerHTML = `<option value="all">All Users</option>`;
    Object.keys(users).forEach(username => {
        if (username !== ADMIN_USERNAME) {
            const option = document.createElement("option");
            option.value = username;
            option.textContent = username;
            userFilter.appendChild(option);
        }
    });
    userFilter.value = filter;
    
    // Add rows to table
    Object.entries(users).forEach(([username, userData]) => {
        if (username === ADMIN_USERNAME) return;
        if (filter !== "all" && filter !== username) return;
        
        userData.records.forEach(record => {
            const tr = document.createElement("tr");
            const personNames = Array.isArray(record.person) ? record.person.join(', ') : record.person;
            
            tr.innerHTML = `
                <td>${username}</td>
                <td>${record.id}</td>
                <td>${record.type}</td>
                <td>${record.brand}</td>
                <td>${record.qty}</td>
                <td>${record.date}</td>
                <td>${personNames}</td>
                <td>
                    <button class="action-btn delete-btn" data-user="${username}" data-id="${record.id}" data-date="${record.date}">Delete</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    });
    
    // Add event listeners to delete buttons
    document.querySelectorAll("#allDataTable .delete-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const username = btn.dataset.user;
            const id = btn.dataset.id;
            const date = btn.dataset.date;
            deleteUserRecord(username, id, date);
        });
    });
}

// Delete a specific record from a user
function deleteUserRecord(username, id, date) {
    if (!confirm(`Are you sure you want to delete this record from user "${username}"?`)) {
        return;
    }
    
    const records = JSON.parse(localStorage.getItem(`records_${username}`) || "[]");
    const newRecords = records.filter(record => !(record.id === id && record.date === date));
    
    localStorage.setItem(`records_${username}`, JSON.stringify(newRecords));
    
    // Log activity
    logActivity("SYSTEM", "Deleted record", `User: ${username}, ID: ${id}, Date: ${date}`);
    
    updateAllDataTable();
    updateDashboard();
    alert("Record deleted successfully.");
}

// Log admin activity
function logActivity(user, action, details) {
    const activity = JSON.parse(localStorage.getItem("adminActivity") || "[]");
    activity.push({
        user: user,
        action: action,
        details: details,
        timestamp: new Date().toISOString()
    });
    localStorage.setItem("adminActivity", JSON.stringify(activity));
}

// Create new user
function createNewUser() {
    const newUsername = document.getElementById("newUsername").value.trim();
    const newPassword = document.getElementById("newPassword").value.trim();
    
    if (newUsername === "" || newPassword === "") {
        alert("Username and password cannot be empty.");
        return;
    }
    
    const users = JSON.parse(localStorage.getItem("users") || "{}");
    
    if (users[newUsername]) {
        alert("Username already exists.");
        return;
    }
    
    users[newUsername] = newPassword;
    localStorage.setItem("users", JSON.stringify(users));
    
    logActivity(loggedInUser, "Created new user", `Username: ${newUsername}`);
    
    document.getElementById("newUsername").value = "";
    document.getElementById("newPassword").value = "";
    alert(`User "${newUsername}" created successfully!`);
    
    updateUserTable();
    updateDashboard();
}

// Initialize admin panel
function initAdmin() {
    updateDashboard();
    updateUserTable();
    updateAllDataTable();
    
    // Navigation tabs
    document.querySelectorAll(".admin-nav button").forEach(btn => {
        btn.addEventListener("click", () => {
            const section = btn.dataset.section;
            
            // Update active button
            document.querySelectorAll(".admin-nav button").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            
            // Update active section
            document.querySelectorAll(".admin-section").forEach(s => s.classList.remove("active"));
            document.getElementById(section).classList.add("active");
            
            // Refresh section if needed
            if (section === "dashboard") updateDashboard();
            if (section === "users") updateUserTable();
            if (section === "allData") updateAllDataTable();
        });
    });
    
    // Apply filter button
    document.getElementById("applyFilter").addEventListener("click", updateAllDataTable);
    
    // Create User button
    document.getElementById("createUserBtn").addEventListener("click", createNewUser);

    // Show/hide password for new user
    document.getElementById("showNewPass").addEventListener("change", function () {
        const passField = document.getElementById("newPassword");
        passField.type = this.checked ? "text" : "password";
    });
    
    // Logout button
    document.getElementById("logoutBtn").addEventListener("click", () => {
        if (confirm("Are you sure you want to logout?")) {
            localStorage.removeItem("loggedInUser");
            window.location.href = "login.html";
        }
    });
}

// Initialize when page loads
document.addEventListener("DOMContentLoaded", initAdmin);
