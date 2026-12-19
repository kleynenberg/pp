// app.js
let rawData = [];
let metrics = [];
let globalExtents = {};
let timer;
let currentYear = 1950;
let isPlaying = false;
let selectedCountry = null;
let searchQuery = "";
let activeRegions = ["Europe", "Asia", "Americas", "Africa"];

let audioCtx = null;
function playAudioTick() {
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(220, audioCtx.currentTime + 0.04);
        gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.04);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.04);
    } catch (e) {}
}

const unitsMap = {
    income: "$",
    life_expectancy: "yrs",
    fertility: "chld",
    child_mortality: "‰",
    population: "",
    cat_tolerance: "s",
    internet_connections: "%",
    eu_subsidies: "€",
    patents: "",
    font_creations: "",
    tvs_per_household: ""
};

const margin = {top: 30, right: 30, bottom: 50, left: 65};
const width = 750 - margin.left - margin.right;
const height = 450 - margin.top - margin.bottom;

const svg = d3.select("#chart-container")
  .append("svg")
  .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
  .attr("preserveAspectRatio", "xMidYMid meet")
  .append("g")
  .attr("transform", `translate(${margin.left},${margin.top})`);

const colorScale = d3.scaleOrdinal(d3.schemeCategory10).domain(["Europe", "Asia", "Americas", "Africa"]);

const xGridGroup = svg.append("g").attr("class", "grid x-grid").attr("transform", `translate(0,${height})`);
const yGridGroup = svg.append("g").attr("class", "grid y-grid");

const xAxisGroup = svg.append("g").attr("transform", `translate(0,${height})`);
const yAxisGroup = svg.append("g");

const xAxisLabel = svg.append("text")
    .attr("class", "axis-label")
    .attr("x", width / 2)
    .attr("y", height + 40)
    .attr("text-anchor", "middle");

const yAxisLabel = svg.append("text")
    .attr("class", "axis-label")
    .attr("transform", "rotate(-90)")
    .attr("x", -height / 2)
    .attr("y", -48)
    .attr("text-anchor", "middle");

const trailsGroup = svg.append("g").attr("class", "trails-layer");
const bubblesGroup = svg.append("g").attr("class", "bubbles-layer");
const labelsGroup = svg.append("g").attr("class", "labels-layer");
const tooltip = d3.select("#tooltip");

d3.json("data.json").then(data => {
    rawData = data;
    metrics = Object.keys(data[0].data["1950"]);

    metrics.forEach(m => {
        d3.select("#x-axis").append("option").text(m).attr("value", m);
        d3.select("#y-axis").append("option").text(m).attr("value", m);
        d3.select("#size-axis").append("option").text(m).attr("value", m);
    });

    metrics.forEach(m => {
        let minVal = Infinity, maxVal = -Infinity;
        rawData.forEach(d => {
            Object.values(d.data).forEach(yrD => {
                const val = yrD[m];
                if (typeof val === 'number') {
                    if (val < minVal) minVal = val;
                    if (val > maxVal) maxVal = val;
                }
            });
        });
        globalExtents[m] = { min: minVal === Infinity ? 0 : minVal, max: maxVal === -Infinity ? 100 : maxVal };
    });

    d3.select("#x-axis").property("value", "income");
    d3.select("#y-axis").property("value", "life_expectancy");
    d3.select("#size-axis").property("value", "population");

    loadSession();
    buildLegend();
    updateChart(currentYear);
});

function loadSession() {
    const saved = localStorage.getItem("four_dim_scatter_session_en");
    if (saved) {
        try {
            const state = JSON.parse(saved);
            if (state.x) d3.select("#x-axis").property("value", state.x);
            if (state.y) d3.select("#y-axis").property("value", state.y);
            if (state.size) d3.select("#size-axis").property("value", state.size);
            if (state.scaling) d3.select("#axis-scaling-mode").property("value", state.scaling);
            if (state.year) {
                currentYear = state.year;
                d3.select("#year-slider").property("value", currentYear);
                d3.select("#year-input").property("value", currentYear);
                d3.select("#year-display").text(currentYear);
            }
            if (state.regions) activeRegions = state.regions;
            if (state.country) selectedCountry = state.country;
            if (state.logX !== undefined) d3.select("#toggle-log-x").property("checked", state.logX);
            if (state.logY !== undefined) d3.select("#toggle-log-y").property("checked", state.logY);
            if (state.gridlines !== undefined) d3.select("#toggle-gridlines").property("checked", state.gridlines);
            if (state.trails !== undefined) d3.select("#toggle-trails").property("checked", state.trails);
            if (state.permLabels !== undefined) d3.select("#toggle-labels").property("checked", state.permLabels);

            showToast("Session restored");
        } catch(e) {}
    }
}

function saveSession() {
    const state = {
        x: d3.select("#x-axis").property("value"),
        y: d3.select("#y-axis").property("value"),
        size: d3.select("#size-axis").property("value"),
        scaling: d3.select("#axis-scaling-mode").property("value"),
        year: currentYear,
        regions: activeRegions,
        country: selectedCountry,
        logX: d3.select("#toggle-log-x").property("checked"),
        logY: d3.select("#toggle-log-y").property("checked"),
        gridlines: d3.select("#toggle-gridlines").property("checked"),
        trails: d3.select("#toggle-trails").property("checked"),
        permLabels: d3.select("#toggle-labels").property("checked")
    };
    localStorage.setItem("four_dim_scatter_session_en", JSON.stringify(state));
}

function showToast(msg) {
    const t = d3.select("#toast").text(msg).style("opacity", 1);
    setTimeout(() => t.style("opacity", 0), 3000);
}

function buildLegend() {
    const legendContainer = d3.select("#chart-legend");
    legendContainer.html("");
    activeRegions.forEach(reg => {
        const item = legendContainer.append("div").attr("class", "legend-item");
        item.append("div").attr("class", "legend-color").style("background-color", colorScale(reg));
        item.append("span").text(reg);
    });
}

function getYearData(year) {
    const yrStr = String(year);
    return rawData.map(d => {
        const yrData = d.data[yrStr] || d.data["2026"];
        return {
            country: d.country,
            region: d.region,
            ...yrData
        };
    });
}

function updateChart(year) {
    const xMetric = d3.select("#x-axis").property("value");
    const yMetric = d3.select("#y-axis").property("value");
    const sizeMetric = d3.select("#size-axis").property("value");
    const scalingMode = d3.select("#axis-scaling-mode").property("value");
    const showGrid = d3.select("#toggle-gridlines").property("checked");
    const showTrails = d3.select("#toggle-trails").property("checked");
    const showLabels = d3.select("#toggle-labels").property("checked");
    const isLogX = d3.select("#toggle-log-x").property("checked");
    const isLogY = d3.select("#toggle-log-y").property("checked");

    const data = getYearData(year).filter(d => activeRegions.includes(d.region));

    let xMin, xMax;
    const xExt = globalExtents[xMetric] || { min: 0, max: 100 };
    if (scalingMode === "fixed-zero") {
        xMin = 0; xMax = xExt.max * 1.1;
    } else if (scalingMode === "fixed-min") {
        xMin = Math.max(isLogX ? 0.1 : 0, xExt.min * 0.9); xMax = xExt.max * 1.1;
    } else {
        const currentVals = data.map(d => d[xMetric]);
        xMin = isLogX ? Math.max(0.1, d3.min(currentVals) * 0.9) : 0;
        xMax = d3.max(currentVals) * 1.1 || 10;
    }

    let yMin, yMax;
    const yExt = globalExtents[yMetric] || { min: 0, max: 100 };
    if (scalingMode === "fixed-zero") {
        yMin = 0; yMax = yExt.max * 1.1;
    } else if (scalingMode === "fixed-min") {
        yMin = Math.max(isLogY ? 0.1 : 0, yExt.min * 0.9); yMax = yExt.max * 1.1;
    } else {
        const currentVals = data.map(d => d[yMetric]);
        yMin = isLogY ? Math.max(0.1, d3.min(currentVals) * 0.9) : 0;
        yMax = d3.max(currentVals) * 1.1 || 10;
    }

    const xScale = isLogX
        ? d3.scaleLog().domain([Math.max(0.1, xMin === 0 ? 0.1 : xMin), xMax]).range([0, width]).nice()
        : d3.scaleLinear().domain([xMin, xMax]).range([0, width]).nice();

    const yScale = isLogY
        ? d3.scaleLog().domain([Math.max(0.1, yMin === 0 ? 0.1 : yMin), yMax]).range([height, 0]).nice()
        : d3.scaleLinear().domain([yMin, yMax]).range([height, 0]).nice();

    const maxSz = globalExtents[sizeMetric] ? globalExtents[sizeMetric].max : 100;
    const rScale = d3.scaleSqrt().domain([0, maxSz]).range([4, 35]);

    const xAxis = isLogX ? d3.axisBottom(xScale).ticks(5, "~s") : d3.axisBottom(xScale);
    const yAxis = isLogY ? d3.axisLeft(yScale).ticks(5, "~s") : d3.axisLeft(yScale);

    xAxisGroup.transition().duration(100).call(xAxis);
    yAxisGroup.transition().duration(100).call(yAxis);

    if (showGrid) {
        xGridGroup.style("display", "block").transition().duration(100).call(
            d3.axisBottom(xScale).tickSize(-height).tickFormat("")
        );
        yGridGroup.style("display", "block").transition().duration(100).call(
            d3.axisLeft(yScale).tickSize(-width).tickFormat("")
        );
    } else {
        xGridGroup.style("display", "none");
        yGridGroup.style("display", "none");
    }

    const xUnit = unitsMap[xMetric] ? ` (${unitsMap[xMetric]})` : "";
    const yUnit = unitsMap[yMetric] ? ` (${unitsMap[yMetric]})` : "";
    xAxisLabel.text(`${xMetric.replace(/_/g, ' ').toUpperCase()}${xUnit}`);
    yAxisLabel.text(`${yMetric.replace(/_/g, ' ').toUpperCase()}${yUnit}`);

    trailsGroup.selectAll("*").remove();
    if (showTrails) {
        data.forEach(d => {
            if (searchQuery && !d.country.toLowerCase().includes(searchQuery)) return;
            const pathPoints = [];
            for (let y = 1950; y <= year; y++) {
                const yrD = rawData.find(item => item.country === d.country)?.data[String(y)];
                if (yrD) {
                    const rawX = yrD[xMetric];
                    const rawY = yrD[yMetric];
                    if ((isLogX && rawX <= 0) || (isLogY && rawY <= 0)) continue;
                    const px = xScale(isLogX ? Math.max(0.1, rawX) : rawX);
                    const py = yScale(isLogY ? Math.max(0.1, rawY) : rawY);
                    pathPoints.push([px, py]);
                }
            }
            if (pathPoints.length > 1) {
                const lineGen = d3.line();
                trailsGroup.append("path")
                    .datum(pathPoints)
                    .attr("class", "trail")
                    .attr("stroke", colorScale(d.region))
                    .attr("d", lineGen);
            }
        });
    }

    const circles = bubblesGroup.selectAll("circle").data(data, d => d.country);

    circles.enter()
        .append("circle")
        .attr("stroke", "#333")
        .attr("stroke-width", 1)
        .on("click", (event, d) => {
            playAudioTick();
            selectedCountry = d.country;
            updateInfoPanel(d, year);
            saveSession();
            updateChart(currentYear);
        })
        .on("mouseover", (event, d) => {
            tooltip.style("opacity", 1)
                   .html(`<strong>${d.country}</strong> (${d.region})<br>${xMetric}: ${d[xMetric]} ${unitsMap[xMetric]}<br>${yMetric}: ${d[yMetric]} ${unitsMap[yMetric]}`);
        })
        .on("mousemove", event => {
            tooltip.style("left", (event.pageX + 10) + "px").style("top", (event.pageY - 20) + "px");
        })
        .on("mouseout", () => tooltip.style("opacity", 0))
        .merge(circles)
        .transition().duration(isPlaying ? 80 : 150).ease(d3.easeLinear)
        .attr("cx", d => xScale(isLogX ? Math.max(0.1, d[xMetric]) : d[xMetric]))
        .attr("cy", d => yScale(isLogY ? Math.max(0.1, d[yMetric]) : d[yMetric]))
        .attr("r", d => rScale(d[sizeMetric] || 10))
        .attr("fill", d => colorScale(d.region))
        .attr("opacity", d => {
            if (searchQuery && !d.country.toLowerCase().includes(searchQuery)) return 0.15;
            if (selectedCountry && selectedCountry !== d.country) return 0.3;
            return 0.75;
        })
        .attr("stroke-width", d => selectedCountry === d.country ? 3 : 1);

    circles.exit().remove();

    labelsGroup.selectAll("*").remove();
    if (showLabels) {
        data.forEach(d => {
            if (searchQuery && !d.country.toLowerCase().includes(searchQuery)) return;
            const rx = xScale(isLogX ? Math.max(0.1, d[xMetric]) : d[xMetric]);
            const ry = yScale(isLogY ? Math.max(0.1, d[yMetric]) : d[yMetric]);
            labelsGroup.append("text")
                .attr("x", rx)
                .attr("y", ry - rScale(d[sizeMetric] || 10) - 4)
                .attr("text-anchor", "middle")
                .attr("font-size", "10px")
                .attr("fill", "#333")
                .text(d.country);
        });
    }

    if (selectedCountry) {
        const activeD = data.find(item => item.country === selectedCountry);
        if (activeD) updateInfoPanel(activeD, year);
    }
}

function updateInfoPanel(d, year) {
    const content = `
        <strong>${d.country}</strong> (${d.region})<br>
        <em>Year: ${year}</em><br><hr>
        <strong>Population:</strong> ${(d.population / 1000000).toFixed(1)}M<br>
        <strong>Income:</strong> $${d.income}<br>
        <strong>Fertility:</strong> ${d.fertility}<br>
        <strong>Life Expectancy:</strong> ${d.life_expectancy} yrs<br>
        <strong>Child Mortality:</strong> ${d.child_mortality}‰<br>
        <strong>Cat Tolerance:</strong> ${d.cat_tolerance}s<br>
        <strong>Internet:</strong> ${d.internet_connections}%<br>
        <strong>EU Subsidy:</strong> €${d.eu_subsidies}<br>
        <strong>Patents:</strong> ${d.patents}<br>
        <strong>Font Creations:</strong> ${d.font_creations}<br>
        <strong>TVs/Household:</strong> ${d.tvs_per_household}
    `;
    d3.select("#info-content").html(content);
}

d3.select("#year-slider").on("input", function() {
    currentYear = +this.value;
    d3.select("#year-display").text(currentYear);
    d3.select("#year-input").property("value", currentYear);
    updateChart(currentYear);
    saveSession();
});

d3.select("#year-slider").on("change", () => playAudioTick());

d3.select("#year-input").on("change", function() {
    playAudioTick();
    let val = +this.value;
    if (val >= 1950 && val <= 2026) {
        currentYear = val;
        d3.select("#year-slider").property("value", currentYear);
        d3.select("#year-display").text(currentYear);
        updateChart(currentYear);
        saveSession();
    }
});

d3.select("#search-country").on("input", function() {
    searchQuery = this.value.toLowerCase().trim();
    updateChart(currentYear);
});

d3.selectAll("select").on("change", function() {
    if (this.id !== "speed-select") {
        playAudioTick();
        updateChart(currentYear);
        saveSession();
    }
});

d3.selectAll("input[type='checkbox']").on("change", function() {
    playAudioTick();
    if (this.classList.contains("reg-filter")) {
        activeRegions = [];
        d3.selectAll(".reg-filter:checked").each(function() {
            activeRegions.push(this.value);
        });
        buildLegend();
    }
    updateChart(currentYear);
    saveSession();
});

d3.select("#run-btn").on("click", function() {
    playAudioTick();
    const speed = +d3.select("#speed-select").property("value");
    if (isPlaying) {
        clearInterval(timer);
        d3.select(this).text("Run");
        isPlaying = false;
    } else {
        d3.select(this).text("Pause");
        isPlaying = true;
        if (currentYear >= 2026) currentYear = 1950;
        timer = setInterval(() => {
            currentYear++;
            d3.select("#year-slider").property("value", currentYear);
            d3.select("#year-display").text(currentYear);
            d3.select("#year-input").property("value", currentYear);
            updateChart(currentYear);
            saveSession();
            if (currentYear >= 2026) {
                clearInterval(timer);
                d3.select("#run-btn").text("Run");
                isPlaying = false;
            }
        }, speed);
    }
});