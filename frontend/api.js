import BACKEND_URL from './config';

const API_BASE_URL = `${BACKEND_URL}/api`;

// Store auth token (in memory, set after login)
let authToken = null;

export const setAuthToken = (token) => {
  authToken = token;
};

export const getAuthToken = () => authToken;

export const clearAuthToken = () => {
  authToken = null;
};

export const apiCall = async (endpoint, method = 'GET', body = null) => {
  const url = `${API_BASE_URL}/${endpoint}`;
  const options = {
    method,
    headers: {
      'Content-Type': 'application/json',
    },
  };

  // Attach auth token if available
  if (authToken) {
    options.headers['Authorization'] = `Bearer ${authToken}`;
  }

  if (body) {
    options.body = JSON.stringify(body);
  }

  try {
    
    const response = await fetch(url, options);
    // For file downloads (Excel), return the blob
    if (endpoint.includes('export/')) {
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Something went wrong');
      }
      return response;
    }
    const data = await response.json();
    if (!response.ok) {
      if (data.requires_device_change) {
        const error = new Error(data.error);
        error.deviceData = data;
        throw error;
      }
      throw new Error(data.error || 'Something went wrong');
    }
    return data;
  } catch (error) {
    console.error(`API Error on ${endpoint}:`, error);
    throw error;
  }
};

export const api = {
  // ─── AUTH ─────────────────────────────────────────────────────
  login: (username, password, role = '', deviceId = '') =>
    apiCall('login/', 'POST', { username, password, ...(role ? { role } : {}), ...(deviceId ? { device_id: deviceId } : {}) }),

  submitDeviceRequest: (username, password, newDeviceId, reason) =>
    apiCall('device-requests/submit/', 'POST', { username, password, new_device_id: newDeviceId, reason }),

  getDeviceRequests: (status = '') =>
    apiCall(`device-requests/${status ? `?status=${status}` : ''}`),

  approveDeviceRequest: (requestId) =>
    apiCall('device-requests/approve/', 'POST', { request_id: requestId }),

  rejectDeviceRequest: (requestId, remarks) =>
    apiCall('device-requests/reject/', 'POST', { request_id: requestId, remarks }),

  managementLogin: (username, password) =>
    apiCall('management/login/', 'POST', { username, password }),

  logout: () =>
    apiCall('logout/', 'POST'),

  resetPassword: (username, currentPassword, newPassword) =>
    apiCall('reset-password/', 'POST', {
      username,
      current_password: currentPassword,
      new_password: newPassword,
    }),

  verifyResetAccount: (email, expectedRole) =>
    apiCall('verify-reset-account/', 'POST', { email, expected_role: expectedRole }),

  directResetPassword: (username, expectedRole, newPassword) =>
    apiCall('direct-reset-password/', 'POST', { username, expected_role: expectedRole, new_password: newPassword }),

  // ─── ATTENDANCE ───────────────────────────────────────────────
  getAttendance: (role, username, date = '', employeeId = '', startDate = '', endDate = '', department = '') => {
    let params = `role=${role}&username=${username}`;
    if (date) params += `&date=${date}`;
    if (employeeId) params += `&employee_id=${employeeId}`;
    if (startDate) params += `&start_date=${startDate}`;
    if (endDate) params += `&end_date=${endDate}`;
    if (department) params += `&department=${department}`;
    return apiCall(`attendance/?${params}`);
  },

  checkIn: (employeeId, latitude, longitude, note = '', onWifi = false, locationAddress = '', wifiSsid = '') =>
    apiCall('attendance/check-in/', 'POST', {
      employee_id: employeeId, latitude, longitude, note,
      on_wifi: onWifi, location_address: locationAddress, wifi_ssid: wifiSsid,
    }),

  checkOut: (employeeId, latitude, longitude, onWifi = false, locationAddress = '', wifiSsid = '') =>
    apiCall('attendance/check-out/', 'POST', {
      employee_id: employeeId, latitude, longitude,
      on_wifi: onWifi, location_address: locationAddress, wifi_ssid: wifiSsid,
    }),

  // ─── LEAVES ───────────────────────────────────────────────────
  getLeaves: (role, username) =>
    apiCall(`leaves/?role=${role}&username=${username}`),

  applyLeave: (employeeId, type, startDate, endDate, reason) =>
    apiCall('leaves/apply/', 'POST', {
      employee_id: employeeId, type,
      start_date: startDate, end_date: endDate, reason,
    }),

  approveLeave: (leaveId, status, adminComment = '', actor = null) =>
    apiCall('leaves/approve/', 'POST', {
      leave_id: leaveId, status, admin_comment: adminComment, actor,
    }),

  // ─── EMPLOYEES ────────────────────────────────────────────────
  getEmployees: (status = 'active', role = 'employee') =>
    apiCall(`employees/?status=${status}&role=${role}`),

  addEmployee: (employeeId, name, department, email = '', designation = '', actor = null) =>
    apiCall('employees/add/', 'POST', { employee_id: employeeId, name, department, email, designation, actor }),

  removeEmployee: (username, actor = null) =>
    apiCall('employees/remove/', 'POST', { username, actor }),

  restoreEmployee: (username, actor = null) =>
    apiCall('employees/restore/', 'POST', { username, actor }),

  adminResetPassword: (username, newPassword) =>
    apiCall('employees/reset-password/', 'POST', { username, new_password: newPassword }),

  signup: (username, password, name, department) =>
    apiCall('signup/', 'POST', { username, password, name, department }),

  // ─── OFFICE SETTINGS ──────────────────────────────────────────
  getOfficeSettings: () =>
    apiCall('office-settings/'),

  saveOfficeSettings: (officeName, latitude, longitude, radiusMeters, wifiSsid, startTime = '', endTime = '') =>
    apiCall('office-settings/save/', 'POST', {
      office_name: officeName, latitude, longitude,
      radius_meters: radiusMeters, wifi_ssid: wifiSsid,
      start_time: startTime, end_time: endTime,
    }),

  // ─── ADMIN DASHBOARD ──────────────────────────────────────────
  getAdminDashboard: (date = '', startDate = '', endDate = '', department = '', employeeId = '') => {
    let params = '';
    if (date) params += `date=${date}&`;
    if (startDate) params += `start_date=${startDate}&`;
    if (endDate) params += `end_date=${endDate}&`;
    if (department) params += `department=${department}&`;
    if (employeeId) params += `employee_id=${employeeId}&`;
    return apiCall(`admin/dashboard/?${params}`);
  },

  // ─── EXPORT ───────────────────────────────────────────────────
  exportAttendance: (date = '', startDate = '', endDate = '', department = '', employeeId = '') => {
    let params = '';
    if (date) params += `date=${date}&`;
    if (startDate) params += `start_date=${startDate}&`;
    if (endDate) params += `end_date=${endDate}&`;
    if (department) params += `department=${department}&`;
    if (employeeId) params += `employee_id=${employeeId}&`;
    return apiCall(`export/attendance/?${params}`);
  },

  // ─── PAYROLL SYSTEM ─────────────────────────────────────────────
  getHolidays: () =>
    apiCall('holidays/'),

  addHoliday: (name, date, type, description = '') =>
    apiCall('holidays/add/', 'POST', { name, date, type, description }),

  setWeeklyOffConfig: (type, customDates = []) =>
    apiCall('weekly-offs/config/', 'POST', { type, custom_dates: customDates }),

  overrideCalendarDay: (date, status, holidayName = '', holidayType = '', payrollStatus = '', description = '') =>
    apiCall('calendar/override/', 'POST', { date, status, holidayName, holidayType, payrollStatus, description }),

  getCalendarMonth: (year, month) =>
    apiCall(`calendar/month/?year=${year}&month=${month}`),

  generatePayroll: (month, admin_user = '') =>
    apiCall('payroll/generate/', 'POST', { month, admin_user }),

  approvePayroll: (month, status, admin_user = '') =>
    apiCall('payroll/approve/', 'POST', { month, status, admin_user }),

  sendPayslipEmail: (employeeId, month, payrollData) =>
    apiCall('payroll/send-email/', 'POST', { employee_id: employeeId, month, payroll_data: payrollData }),

  sendPayslipToAll: (month, payrollData) =>
    apiCall('payroll/send-all/', 'POST', { month, payroll_data: payrollData }),

  getPayrollHistory: (month = '', employeeId = '') => {
    let params = `month=${month}&employee_id=${employeeId}`;
    return apiCall(`payroll/history/?${params}`);
  },

  // ─── SALARY MANAGEMENT ─────────────────────────────────────────────
  getSalaries: (employeeId = '') => {
    let params = employeeId ? `employee_id=${employeeId}` : '';
    return apiCall(`salaries/?${params}`);
  },

  setEmployeeSalary: (employeeId, grossSalary, username = 'admin') =>
    apiCall('salaries/set/', 'POST', { employee_id: employeeId, gross_salary: grossSalary, username }),

  deleteEmployeeSalary: (employeeId, username = 'admin') =>
    apiCall('salaries/delete/', 'POST', { employee_id: employeeId, username }),

  // ─── MANAGEMENT: CREATE ADMIN ────────────────────────────────────
  createAdmin: (username, password, name, department, email = '', designation = '', actor = null) =>
    apiCall('management/create-admin/', 'POST', { username, password, name, department, email, designation, actor }),

  getSentEmails: (page = 1, pageSize = 50, emailType = '', status = '', recipientEmail = '') => {
    let params = `page=${page}&page_size=${pageSize}`;
    if (emailType) params += `&email_type=${emailType}`;
    if (status) params += `&status=${status}`;
    if (recipientEmail) params += `&recipient_email=${recipientEmail}`;
    return apiCall(`emails/sent/?${params}`);
  },

  // ─── LIFE-BASED PENALTY SYSTEM ────────────────────────────────────
  getPenaltyLives: (employeeId) =>
    apiCall(`penalty/lives/?employee_id=${employeeId}`),

  resetPenaltyLives: (employeeId, actor = null) =>
    apiCall('penalty/reset/', 'POST', { employee_id: employeeId, actor }),
};