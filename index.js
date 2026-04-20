
    // =========================== ALGORITHMS ==============================
    function parseRef(str) {
      return str
        .replace(/,/g, " ")
        .split(/\s+/)
        .filter(Boolean)
        .map(Number)
        .filter((x) => !isNaN(x));
    }

    function fifo(ref, frames) {
      const arr = new Array(frames).fill(null);
      let ptr = 0;
      const steps = [];
      let hit = 0, fault = 0;
      ref.forEach((p, i) => {
        let isHit = false;
        if (arr.includes(p)) {
          hit++;
          isHit = true;
        } else {
          fault++;
          if (arr.includes(null)) {
            arr[arr.indexOf(null)] = p;
          } else {
            arr[ptr] = p;
            ptr = (ptr + 1) % frames;
          }
        }
        steps.push({ step: i + 1, page: p, frames: [...arr], hit: isHit });
      });
      return { name: "FIFO", steps, hit, fault };
    }

    function lru(ref, frames) {
      const arr = new Array(frames).fill(null);
      const used = {};
      const steps = [];
      let hit = 0, fault = 0;

      ref.forEach((p, i) => {
        let isHit = false;
        if (arr.includes(p)) {
          hit++;
          isHit = true;
        } else {
          fault++;
          if (arr.includes(null)) {
            arr[arr.indexOf(null)] = p;
          } else {
            // least recently used
            let lruPage = arr[0];
            let minIndex = used[lruPage] ?? -1;
            arr.forEach((page) => {
              const idx = used[page] ?? -1;
              if (idx < minIndex) {
                minIndex = idx;
                lruPage = page;
              }
            });
            arr[arr.indexOf(lruPage)] = p;
          }
        }
        used[p] = i;
        steps.push({ step: i + 1, page: p, frames: [...arr], hit: isHit });
      });

      return { name: "LRU", steps, hit, fault };
    }

    function optimal(ref, frames) {
      const arr = new Array(frames).fill(null);
      const steps = [];
      let hit = 0, fault = 0;

      ref.forEach((p, i) => {
        let isHit = false;
        if (arr.includes(p)) {
          hit++;
          isHit = true;
        } else {
          fault++;
          if (arr.includes(null)) {
            arr[arr.indexOf(null)] = p;
          } else {
            const future = arr.map((page) => {
              const idx = ref.slice(i + 1).indexOf(page);
              return idx === -1 ? 999 : idx;
            });
            const replaceIndex = future.indexOf(Math.max(...future));
            arr[replaceIndex] = p;
          }
        }
        steps.push({ step: i + 1, page: p, frames: [...arr], hit: isHit });
      });

      return { name: "Optimal", steps, hit, fault };
    }

    function lfu(ref, frames) {
      const arr = new Array(frames).fill(null);
      const freq = {};
      const steps = [];
      let hit = 0, fault = 0;

      ref.forEach((p, i) => {
        freq[p] = (freq[p] || 0) + 1;
        let isHit = false;

        if (arr.includes(p)) {
          hit++;
          isHit = true;
        } else {
          fault++;
          if (arr.includes(null)) {
            arr[arr.indexOf(null)] = p;
          } else {
            let least = arr[0];
            let leastFreq = freq[least] ?? 0;
            arr.forEach((page) => {
              const fr = freq[page] ?? 0;
              if (fr < leastFreq) {
                leastFreq = fr;
                least = page;
              }
            });
            arr[arr.indexOf(least)] = p;
          }
        }
        steps.push({ step: i + 1, page: p, frames: [...arr], hit: isHit });
      });

      return { name: "LFU", steps, hit, fault };
    }

    const ALGO_FUNCS = { FIFO: fifo, LRU: lru, Optimal: optimal, LFU: lfu };

    // =========================== STATE ==============================
    let results = {};
    let animIndex = 0;
    let animTimer = null;
    let currentAlgo = "FIFO";

    // Chart instances
    let faultBarChart = null;
    let hitLineChart = null;
    let faultPieChart = null;

    // =========================== DOM ELEMENTS =======================
    const refInput = document.getElementById("refInput");
    const framesInput = document.getElementById("framesInput");
    const algoSelect = document.getElementById("algoSelect");
    const speedRange = document.getElementById("speedRange");
    const speedValue = document.getElementById("speedValue");

    const runBtn = document.getElementById("runBtn");
    const randomBtn = document.getElementById("randomBtn");
    const animBtn = document.getElementById("animBtn");

    const simInfo = document.getElementById("simInfo");
    const simThead = document.getElementById("simThead");
    const simTbody = document.getElementById("simTbody");

    const statsTbody = document.getElementById("statsTbody");
    const bestAlgoText = document.getElementById("bestAlgoText");

    // =========================== HELPERS ============================
    speedRange.addEventListener("input", () => {
      speedValue.textContent = speedRange.value;
    });

    randomBtn.addEventListener("click", () => {
      const len = Math.floor(Math.random() * 8) + 10; // 10–17
      const arr = Array.from({ length: len }, () => Math.floor(Math.random() * 10));
      refInput.value = arr.join(" ");
      simInfo.textContent = `Random reference generated (${len} pages).`;
    });

    runBtn.addEventListener("click", () => {
      const ref = parseRef(refInput.value);
      const frames = parseInt(framesInput.value, 10);

      if (!ref.length || isNaN(frames) || frames <= 0) {
        alert("Please enter a valid reference string and positive number of frames.");
        return;
      }

      // compute all algorithms
      results = {};
      for (const [name, func] of Object.entries(ALGO_FUNCS)) {
        results[name] = func(ref, frames);
      }

      currentAlgo = algoSelect.value || "FIFO";
      buildStats();
      buildCharts();
      prepareSimulation();
      simInfo.textContent = `Simulation ready. Visualizing ${currentAlgo} with ${frames} frames on ${ref.length} pages.`;
      animBtn.disabled = false;
      animBtn.textContent = "🎬 Play Animation";

      if (animTimer) {
        clearInterval(animTimer);
        animTimer = null;
      }
    });

    animBtn.addEventListener("click", () => {
      if (!results || !Object.keys(results).length) return;

      if (animTimer) {
        clearInterval(animTimer);
        animTimer = null;
        animBtn.textContent = "🎬 Play Animation";
        simInfo.textContent = "Animation paused.";
      } else {
        currentAlgo = algoSelect.value || "FIFO";
        prepareSimulation(); // restart
        startAnimation();
        animBtn.textContent = "⏸ Pause Animation";
      }
    });

    algoSelect.addEventListener("change", () => {
      if (!results || !Object.keys(results).length) return;
      currentAlgo = algoSelect.value;
      prepareSimulation();
      simInfo.textContent = `Switched visualization to ${currentAlgo}. Click Play Animation to see step-by-step.`;
    });

    function prepareSimulation() {
      if (!results[currentAlgo]) return;
      const steps = results[currentAlgo].steps;
      if (!steps.length) return;

      // table header
      simThead.innerHTML = "";
      simTbody.innerHTML = "";
      const framesCount = steps[0].frames.length;
      const tr = document.createElement("tr");

      const thStep = document.createElement("th");
      thStep.textContent = "Step";
      tr.appendChild(thStep);

      const thPage = document.createElement("th");
      thPage.textContent = "Page";
      tr.appendChild(thPage);

      for (let i = 0; i < framesCount; i++) {
        const th = document.createElement("th");
        th.textContent = `F${i + 1}`;
        tr.appendChild(th);
      }

      simThead.appendChild(tr);
      animIndex = 0;
    }

    function startAnimation() {
      if (animTimer) clearInterval(animTimer);
      simTbody.innerHTML = "";
      animIndex = 0;
      const steps = results[currentAlgo].steps;
      const total = steps.length;
      const speed = parseInt(speedRange.value, 10);

      animTimer = setInterval(() => {
        if (animIndex >= total) {
          clearInterval(animTimer);
          animTimer = null;
          animBtn.textContent = "🎬 Play Animation";
          simInfo.textContent = `Animation finished for ${currentAlgo}.`;
          return;
        }

        const rowData = steps[animIndex];
        const tr = document.createElement("tr");
        tr.classList.add("row-animate");
        tr.classList.add(rowData.hit ? "hit-row" : "fault-row");

        const tdStep = document.createElement("td");
        tdStep.textContent = rowData.step;
        tr.appendChild(tdStep);

        const tdPage = document.createElement("td");
        tdPage.textContent = rowData.page;
        tr.appendChild(tdPage);

        rowData.frames.forEach((f) => {
          const td = document.createElement("td");
          td.textContent = f === null ? "-" : f;
          tr.appendChild(td);
        });

        simTbody.appendChild(tr);
        simTbody.parentElement.scrollTop = simTbody.parentElement.scrollHeight;

        simInfo.textContent = `Algorithm: ${currentAlgo} | Step ${rowData.step} / ${total} | ${
          rowData.hit ? "✅ Hit" : "❌ Fault"
        }`;
        animIndex++;
      }, speed);
    }

    // =========================== STATS ============================
    function buildStats() {
      statsTbody.innerHTML = "";
      let bestAlgo = null;
      let bestFault = Infinity;

      for (const [name, res] of Object.entries(results)) {
        const tr = document.createElement("tr");
        const total = res.hit + res.fault;
        const ratio = total ? (res.hit / total).toFixed(3) : "0.000";

        const tdName = document.createElement("td");
        tdName.textContent = name;
        tr.appendChild(tdName);

        const tdFault = document.createElement("td");
        tdFault.textContent = res.fault;
        tr.appendChild(tdFault);

        const tdHit = document.createElement("td");
        tdHit.textContent = res.hit;
        tr.appendChild(tdHit);

        const tdRatio = document.createElement("td");
        tdRatio.textContent = ratio;
        tr.appendChild(tdRatio);

        statsTbody.appendChild(tr);

        if (res.fault < bestFault) {
          bestFault = res.fault;
          bestAlgo = name;
        }
      }

      bestAlgoText.textContent =
        bestAlgo != null
          ? `Best Algorithm (min faults): ${bestAlgo} → ${bestFault} faults`
          : "Best Algorithm: —";
    }

    // =========================== GRAPHS ============================
    function buildCharts() {
      const labels = Object.keys(results);
      const faults = labels.map((k) => results[k].fault);
      const hits = labels.map((k) => results[k].hit);

      // Fault bar
      const faultCtx = document.getElementById("faultBar").getContext("2d");
      if (faultBarChart) faultBarChart.destroy();
      faultBarChart = new Chart(faultCtx, {
        type: "bar",
        data: {
          labels,
          datasets: [
            {
              label: "Faults",
              data: faults,
              borderWidth: 1,
              backgroundColor: ["#00ff6eaa", "#00f7ffaa", "#ff3effaa", "#ffaa00aa"],
              borderColor: "#00f7ff",
            },
          ],
        },
        options: {
          plugins: { legend: { display: false } },
          scales: {
            x: {
              ticks: { color: "#cbe8ff" },
              grid: { display: false },
            },
            y: {
              ticks: { color: "#cbe8ff" },
              grid: { color: "rgba(0,247,255,0.25)" },
            },
          },
        },
      });

      // Hit line
      const hitCtx = document.getElementById("hitLine").getContext("2d");
      if (hitLineChart) hitLineChart.destroy();
      hitLineChart = new Chart(hitCtx, {
        type: "line",
        data: {
          labels,
          datasets: [
            {
              label: "Hits",
              data: hits,
              borderColor: "#00ff6e",
              backgroundColor: "rgba(0,255,110,0.2)",
              pointBackgroundColor: "#00f7ff",
              pointRadius: 4,
              tension: 0.3,
            },
          ],
        },
        options: {
          plugins: { legend: { display: false } },
          scales: {
            x: {
              ticks: { color: "#cbe8ff" },
              grid: { color: "rgba(0,247,255,0.15)" },
            },
            y: {
              ticks: { color: "#cbe8ff" },
              grid: { color: "rgba(0,247,255,0.25)" },
            },
          },
        },
      });

      // Fault pie
      const pieCtx = document.getElementById("faultPie").getContext("2d");
      if (faultPieChart) faultPieChart.destroy();
      faultPieChart = new Chart(pieCtx, {
        type: "pie",
        data: {
          labels,
          datasets: [
            {
              data: faults,
              backgroundColor: ["#00ff6eaa", "#00f7ffaa", "#ff3effaa", "#ffaa00aa"],
              borderColor: "#050810",
              borderWidth: 1,
            },
          ],
        },
        options: {
          plugins: {
            legend: {
              labels: {
                color: "#e5f3ff",
                font: { size: 10 },
              },
            },
          },
        },
      });
    }

    // Initial speed text
    speedValue.textContent = speedRange.value;
  