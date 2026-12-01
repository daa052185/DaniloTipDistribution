// TIPSHARE
// Hours-Based Credit Card Tip Distribution System

const employeeTable = document.getElementById("employeeTable");
const resultTable = document.getElementById("resultTable");
const message = document.getElementById("message");

let currentReport = null;

// FORMAT CURRENCY

function currency(amount) {
    return amount.toLocaleString("en-US", {
        style: "currency",
        currency: "USD"
    });
}

// DISPLAY STATUS MESSAGE

function showMessage(text, type) {
    message.textContent = text;
    message.className = type;
}

// CLEAR OLD RESULTS

function clearResults() {
    currentReport = null;

    const values = {
        summaryTips: "$0.00",
        summaryHours: "0.00",
        hourlyRate: "$0.00",
        employeeCount: "0",
        reportHours: "0.00",
        reportShare: "0%",
        reportTotal: "$0.00",
        reconcileTips: "$0.00",
        distributedTips: "$0.00",
        remainingBalance: "$0.00"
    };

    Object.entries(values).forEach(([id, value]) => {
        document.getElementById(id).textContent = value;
    });

    resultTable.innerHTML = `
        <tr>
            <td colspan="5" class="empty-state">
                No distribution calculated yet.
            </td>
        </tr>
    `;

    document.getElementById("reportDetails").textContent =
        "Calculate distribution to generate your report.";

    document.getElementById("downloadBtn").disabled = true;
    document.getElementById("printBtn").disabled = true;

    showMessage("", "");
}

// ADD EMPLOYEE ROW

function addEmployee() {
    const row = document.createElement("tr");

    row.innerHTML = `
        <td>
            <input
                type="text"
                class="employee-id"
                aria-label="Employee ID"
                placeholder="Optional">
        </td>

        <td>
            <input
                type="text"
                class="employee-name"
                aria-label="Employee name"
                placeholder="Employee name">
        </td>

        <td>
            <input
                type="number"
                class="employee-hours"
                aria-label="Hours worked"
                min="0"
                step="0.01"
                placeholder="0.00">
        </td>

        <td class="no-print">
            <button type="button" class="remove-btn">
                Remove
            </button>
        </td>
    `;

    row.querySelector(".remove-btn").addEventListener("click", () => {
        row.remove();
        clearResults();
    });

    employeeTable.appendChild(row);

    clearResults();
}

// CALCULATE TIP DISTRIBUTION

function calculateDistribution() {

    clearResults();

    const businessName =
        document.getElementById("businessName").value.trim();

    const startDate =
        document.getElementById("startDate").value;

    const endDate =
        document.getElementById("endDate").value;

    const distributionDate =
        document.getElementById("distributionDate").value;

    const tipInput =
        document.getElementById("totalTips");

    const totalTips = Number(tipInput.value);

    // VALIDATE BUSINESS INFORMATION

    if (!businessName) {
        showMessage("Please enter the business name.", "error");
        return;
    }

    if (!startDate || !endDate || !distributionDate) {
        showMessage("Please complete all date fields.", "error");
        return;
    }

    if (startDate > endDate) {
        showMessage("The end date cannot be before the start date.", "error");
        return;
    }

    if (distributionDate < endDate) {
        showMessage("The distribution date cannot be before the pay period ends.", "error");
        return;
    }

    if (
        tipInput.value === "" ||
        !tipInput.checkValidity() ||
        !Number.isFinite(totalTips) ||
        totalTips < 0 ||
        totalTips > 1000000
    ) {
        showMessage("Please enter a valid tip amount between $0 and $1,000,000.", "error");
        return;
    }

    // COLLECT EMPLOYEE DATA

    const employees = [];
    const employeeIDs = new Set();

    const rows = employeeTable.querySelectorAll("tr");

    for (const row of rows) {

        const id = row.querySelector(".employee-id").value.trim();

        const name = row.querySelector(".employee-name").value.trim();

        const hoursInput = row.querySelector(".employee-hours");

        const hours = Number(hoursInput.value);

        // Ignore completely empty rows

        if (!id && !name && hoursInput.value === "") {
            continue;
        }

        if (
            !name ||
            hoursInput.value === "" ||
            !hoursInput.checkValidity() ||
            !Number.isFinite(hours) ||
            hours <= 0 ||
            hours > 10000
        ) {
            showMessage(
                "Each participating employee needs a name and valid positive hours.",
                "error"
            );
            return;
        }

        if (id && employeeIDs.has(id.toLowerCase())) {
            showMessage("Duplicate employee ID detected.", "error");
            return;
        }

        if (id) {
            employeeIDs.add(id.toLowerCase());
        }

        employees.push({
            id: id,
            name: name,
            hours: hours,
            hourUnits: Math.round(hours * 100)
        });
    }

    if (employees.length === 0) {
        showMessage("Please add at least one eligible employee.", "error");
        return;
    }

    // CALCULATE TOTAL HOURS

    const totalHourUnits = employees.reduce(
        (sum, employee) => sum + employee.hourUnits,
        0
    );

    const totalHours = totalHourUnits / 100;

    // CONVERT MONEY TO INTEGER CENTS

    const totalCents = Math.round(totalTips * 100);

    // CALCULATE HOURLY TIP RATE

    const tipRate = (totalCents / 100) / totalHours;

    // CALCULATE INDIVIDUAL TIP PAYOUTS

    // Use integer arithmetic to avoid floating-point
    // rounding errors in the final distribution.

    employees.forEach((employee, index) => {

        const numerator =
            BigInt(totalCents) * BigInt(employee.hourUnits);

        const denominator = BigInt(totalHourUnits);

        employee.index = index;

        employee.payoutCents = Number(numerator / denominator);

        employee.remainder = numerator % denominator;

        employee.percentage =
            (employee.hourUnits / totalHourUnits) * 100;
    });

    // RECONCILE REMAINING PENNIES

    let allocatedCents = employees.reduce(
        (sum, employee) => sum + employee.payoutCents,
        0
    );

    let remainingCents = totalCents - allocatedCents;

    // Largest remainder rounding method

    const sortedEmployees = [...employees].sort((a, b) => {

        if (a.remainder === b.remainder) {
            return a.index - b.index;
        }

        return a.remainder > b.remainder ? -1 : 1;
    });

    for (let i = 0; i < remainingCents; i++) {
        sortedEmployees[i].payoutCents += 1;
    }

    // CALCULATE FINAL TOTALS

    const distributedCents = employees.reduce(
        (sum, employee) => sum + employee.payoutCents,
        0
    );

    const totalDistributed = distributedCents / 100;

    const remainingBalance =
        (totalCents - distributedCents) / 100;

    // UPDATE SUMMARY DASHBOARD

    document.getElementById("summaryTips").textContent =
        currency(totalCents / 100);

    document.getElementById("summaryHours").textContent =
        totalHours.toFixed(2);

    document.getElementById("hourlyRate").textContent =
        currency(tipRate);

    document.getElementById("employeeCount").textContent =
        employees.length;

    // GENERATE EMPLOYEE DISTRIBUTION TABLE

    resultTable.innerHTML = "";

    employees.forEach(employee => {

        const row = document.createElement("tr");

        const values = [
            employee.id || "—",
            employee.name,
            employee.hours.toFixed(2),
            employee.percentage.toFixed(2) + "%",
            currency(employee.payoutCents / 100)
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        resultTable.appendChild(row);
    });

    // UPDATE REPORT TOTALS

    document.getElementById("reportHours").textContent =
        totalHours.toFixed(2);

    document.getElementById("reportShare").textContent =
        "100%";

    document.getElementById("reportTotal").textContent =
        currency(totalDistributed);

    document.getElementById("reconcileTips").textContent =
        currency(totalCents / 100);

    document.getElementById("distributedTips").textContent =
        currency(totalDistributed);

    document.getElementById("remainingBalance").textContent =
        currency(remainingBalance);

    document.getElementById("reportDetails").textContent =
        `${businessName} | Pay Period: ${startDate} to ${endDate} | Distribution: ${distributionDate}`;

    // SAVE REPORT TEMPORARILY IN MEMORY

    currentReport = {
        businessName,
        startDate,
        endDate,
        distributionDate,
        totalTips: totalCents / 100,
        totalHours,
        tipRate,
        totalDistributed,
        remainingBalance,
        employees
    };

    document.getElementById("downloadBtn").disabled = false;
    document.getElementById("printBtn").disabled = false;

    showMessage(
        "Distribution calculated successfully. All tips have been reconciled.",
        "success"
    );
}

// CSV FIELD FORMATTING

function csvCell(value) {

    let text = String(value ?? "");

    // Protect spreadsheet applications from formulas
    // entered into employee names or other text fields.

    if (/^\s*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) {
        text = "'" + text;
    }

    return '"' + text.replace(/"/g, '""') + '"';
}

// DOWNLOAD CSV REPORT

function downloadCSV() {

    if (!currentReport) {
        return;
    }

    const report = currentReport;

    const rows = [
        ["TIPSHARE DISTRIBUTION REPORT"],
        ["Business Name", report.businessName],
        ["Pay Period Start", report.startDate],
        ["Pay Period End", report.endDate],
        ["Distribution Date", report.distributionDate],
        ["Total Credit Card Tips", report.totalTips.toFixed(2)],
        ["Total Staff Hours", report.totalHours.toFixed(2)],
        ["Hourly Tip Rate (Approx.)", report.tipRate.toFixed(6)],
        [],
        [
            "Employee ID",
            "Employee Name",
            "Hours Worked",
            "Tip Share (%)",
            "Tip Payout"
        ]
    ];

    report.employees.forEach(employee => {

        rows.push([
            employee.id,
            employee.name,
            employee.hours.toFixed(2),
            employee.percentage.toFixed(2),
            (employee.payoutCents / 100).toFixed(2)
        ]);
    });

    rows.push([
        "",
        "TOTAL",
        report.totalHours.toFixed(2),
        "100.00",
        report.totalDistributed.toFixed(2)
    ]);

    rows.push([]);

    rows.push([
        "Undistributed Balance",
        report.remainingBalance.toFixed(2)
    ]);

    const csvContent = rows
        .map(row => row.map(csvCell).join(","))
        .join("\r\n");

    const blob = new Blob(
        ["\uFEFF", csvContent],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download =
        `TipShare_${report.startDate}_${report.endDate}.csv`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// RESET APPLICATION

function resetApplication() {

    if (!confirm("Clear all business and employee information?")) {
        return;
    }

    document.querySelectorAll("input").forEach(input => {
        input.value = "";
    });

    employeeTable.innerHTML = "";

    for (let i = 0; i < 3; i++) {
        addEmployee();
    }

    clearResults();
}

// BUTTON EVENT LISTENERS

document.getElementById("addEmployee")
    .addEventListener("click", addEmployee);

document.getElementById("calculateBtn")
    .addEventListener("click", calculateDistribution);

document.getElementById("downloadBtn")
    .addEventListener("click", downloadCSV);

document.getElementById("resetBtn")
    .addEventListener("click", resetApplication);

document.getElementById("printBtn")
    .addEventListener("click", () => {
        if (currentReport) {
            window.print();
        }
    });

// INVALIDATE REPORT WHEN INPUTS CHANGE

document.querySelector("main").addEventListener("input", () => {
    if (currentReport) {
        clearResults();
        showMessage(
            "Information changed. Please recalculate the distribution.",
            ""
        );
    }
});

// CREATE THREE EMPTY EMPLOYEE ROWS ON PAGE LOAD

for (let i = 0; i < 3; i++) {
    addEmployee();
}
