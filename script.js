document.addEventListener("DOMContentLoaded", () => {
    // DOM Elements
    const channelTypeSelect = document.getElementById('channelType');
    const tbsInput = document.getElementById('tbsInput');
    const codeRateInput = document.getElementById('codeRateInput');
    const codeRateDisplay = document.getElementById('codeRateDisplay');
    const flowDiagram = document.getElementById('flowDiagram');
    const tooltip = document.getElementById('tooltip');
    
    // Outputs
    const codingSchemeOut = document.getElementById('codingSchemeOut');
    const bgOut = document.getElementById('bgOut');
    const cbOut = document.getElementById('cbOut');
    const bgRow = document.getElementById('bg-row');
    const cbRow = document.getElementById('cb-row');
    const tbsGroup = document.getElementById('tbs-group');

    // State Variables
    let channelType = channelTypeSelect.value;
    let tbs = parseInt(tbsInput.value);
    let codeRate = parseFloat(codeRateInput.value);

    // Initial render
    updateState();

    // Event Listeners
    channelTypeSelect.addEventListener('change', (e) => {
        channelType = e.target.value;
        if(channelType === 'DCI' || channelType === 'UCI') {
            tbsInput.value = Math.min(parseInt(tbsInput.value), 140); // Usually control is small
        }
        tbs = parseInt(tbsInput.value);
        updateState();
    });

    tbsInput.addEventListener('input', (e) => {
        let val = parseInt(e.target.value);
        if (isNaN(val) || val < 1) val = 1;
        tbs = val;
        updateState();
    });

    codeRateInput.addEventListener('input', (e) => {
        codeRate = parseFloat(e.target.value);
        codeRateDisplay.textContent = codeRate.toFixed(2);
        updateState();
    });

    function updateState() {
        // Validation for DCI/UCI
        if (channelType === 'DCI' || channelType === 'UCI') {
            codingSchemeOut.textContent = "Polar";
            bgRow.style.display = 'none';
            cbRow.style.display = 'none';
            
            // Generate Polar Nodes
            renderFlow(getPolarFlowNodes());
        } else {
            codingSchemeOut.textContent = "LDPC";
            bgRow.style.display = 'flex';
            cbRow.style.display = 'flex';

            // Calculate LDPC params
            const { bg, c, z_max } = calculateLDPCParams(tbs, codeRate);
            bgOut.textContent = "BG" + bg;
            cbOut.textContent = c;

            // Generate LDPC Nodes
            renderFlow(getLDPCFlowNodes(bg, c, z_max));
        }
    }

    function calculateLDPCParams(A, R) {
        let bg = 1;
        // LDPC Base Graph Selection (3GPP TS 38.212 Section 7.2.2)
        if (A <= 292 || (A <= 3824 && R <= 0.67) || R <= 0.25) {
            bg = 2;
        } else {
            bg = 1;
        }

        // TB CRC Attachment
        const tbCrcSize = (A > 3824) ? 24 : 16;
        const B = A + tbCrcSize;

        // Code Block Segmentation
        const z_max = (bg === 1) ? 8448 : 3840;
        let c = 1;
        if (B > z_max) {
            c = Math.ceil(B / (z_max - 24));
        }

        return { bg, c, z_max };
    }

    function getLDPCFlowNodes(bg, c, z_max) {
        let tbCrcSize = (tbs > 3824) ? 24 : 16;
        let b = tbs + tbCrcSize;
        
        let nodes = [
            {
                id: 'tb-crc',
                title: 'Transport Block CRC Attachment',
                desc: `Input A=${tbs}. Added ${tbCrcSize}-bit CRC (B=${b})`,
                active: true,
                skipped: false,
                tooltipTitle: 'TB CRC Attachment (5.1)',
                tooltipText: 'Adds error detection bits to the complete block. >3824 bits uses 24-bit CRC, otherwise 16-bit CRC.'
            },
            {
                id: 'ldpc-bg',
                title: 'LDPC Base Graph Selection',
                desc: `Selected: BG${bg}`,
                active: true,
                skipped: false,
                tooltipTitle: 'Base Graph Selection (7.2.2.2.2)',
                tooltipText: `BG1 for large payloads/high rates. BG2 for small payloads (<=292), low rates (<=0.25), or A<=3824 & R<=0.67.`
            },
            {
                id: 'cb-segmentation',
                title: 'Code Block Segmentation',
                desc: c > 1 ? `Segmented into C=${c} blocks + CB-CRCs` : `B <= ${z_max}, no segmentation (C=1)`,
                active: true,
                skipped: c === 1,
                tooltipTitle: 'CB Segmentation (5.2.2)',
                tooltipText: `Splits large TBs into smaller blocks (Max length: BG1=8448, BG2=3840). Adds 24-bit CRC to each segment if C > 1.`
            },
            {
                id: 'channel-coding',
                title: 'LDPC Channel Coding',
                desc: `Encoding using BG${bg}`,
                active: true,
                skipped: false,
                tooltipTitle: 'LDPC Coding (5.3.2)',
                tooltipText: 'Applies parity check matrix logic to encode bits using the selected LDPC Base Graph.'
            },
            {
                id: 'rate-matching',
                title: 'Rate Matching',
                desc: `Target rate R=${codeRate}`,
                active: true,
                skipped: false,
                tooltipTitle: 'Rate Matching (5.4.1.1)',
                tooltipText: 'Bit selection via a circular buffer and interleaving to match allocated physical resources.'
            },
            {
                id: 'concatenation',
                title: 'Code Block Concatenation',
                desc: c > 1 ? `Concatenating C=${c} blocks` : `Single block passed verbatim`,
                active: true,
                skipped: c === 1,
                tooltipTitle: 'CB Concatenation (5.5)',
                tooltipText: 'Combines the individually rate-matched code blocks back into a single bit stream.'
            }
        ];
        return nodes;
    }

    function getPolarFlowNodes() {
        return [
            {
                id: 'crc-attach',
                title: 'CRC Attachment',
                desc: `Input A=${tbs}. DCI/UCI CRC added`,
                active: true,
                skipped: false,
                tooltipTitle: 'CRC Attachment (5.1)',
                tooltipText: 'Control information attaches a specific CRC (e.g., 24-bit for DCI).'
            },
            {
                id: 'polar-coding',
                title: 'Polar Channel Coding',
                desc: `Encoding control info`,
                active: true,
                skipped: false,
                tooltipTitle: 'Polar Coding (5.3.1)',
                tooltipText: 'Transforms bits using successive cancellation (CA-SCL) algorithms, exploiting channel polarization.'
            },
            {
                id: 'rate-matching',
                title: 'Rate Matching',
                desc: 'Bit selection & Puncturing',
                active: true,
                skipped: false,
                tooltipTitle: 'Rate Matching (5.4.1.2)',
                tooltipText: 'Performs sub-block interleaving, bit extraction, and puncturing/shortening to fit target structure.'
            }
        ];
    }

    function renderFlow(nodes) {
        flowDiagram.innerHTML = '';
        
        nodes.forEach((node, index) => {
            const div = document.createElement('div');
            let classes = ['flow-node'];
            if (node.active && !node.skipped) classes.push('active');
            if (node.skipped) classes.push('skipped');
            
            div.className = classes.join(' ');
            div.style.animation = `slideDown 0.4s ease forwards ${index * 0.1}s`;
            
            div.innerHTML = `
                <div class="node-title">${node.title}</div>
                <div class="node-desc">${node.desc}</div>
            `;

            // Hover tooltip logic
            div.addEventListener('mouseenter', (e) => {
                tooltip.innerHTML = `<h4>${node.tooltipTitle}</h4><p>${node.tooltipText}</p>`;
                tooltip.classList.add('visible');
                
                // Position tooltip
                const rect = div.getBoundingClientRect();
                
                // Align to the right of the node
                tooltip.style.left = `${rect.right + 20}px`;
                tooltip.style.top = `${rect.top + window.scrollY}px`;
            });

            div.addEventListener('mouseleave', () => {
                tooltip.classList.remove('visible');
            });

            flowDiagram.appendChild(div);
        });
    }

    // Update tooltip position on scroll just in case
    window.addEventListener('scroll', () => {
        tooltip.classList.remove('visible');
    });

    // Tab Switching Logic
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabPanes = document.querySelectorAll('.tab-pane');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove active from all
            tabBtns.forEach(b => b.classList.remove('active'));
            tabPanes.forEach(p => p.classList.remove('active'));

            // Add active to current
            btn.classList.add('active');
            const targetId = btn.getAttribute('data-target');
            document.getElementById(targetId).classList.add('active');
        });
    });

    // --- Interactive LDPC Logic ---
    const snrInput = document.getElementById('snrInput');
    const snrDisplay = document.getElementById('snrDisplay');
    const transmitBtn = document.getElementById('transmitBtn');
    const txSignalList = document.getElementById('txSignalList');
    const rxSignalList = document.getElementById('rxSignalList');
    const vnLayer = document.getElementById('vnLayer');
    const cnLayer = document.getElementById('cnLayer');
    const edgesSvg = document.getElementById('edgesSvg');

    if(snrInput) {
        snrInput.addEventListener('input', (e) => {
            snrDisplay.textContent = parseFloat(e.target.value).toFixed(1) + " dB";
        });

        transmitBtn.addEventListener('click', runSimulation);

        // H matrix for (7,4) code
        const H = [
            [1, 1, 0, 1, 1, 0, 0],
            [0, 1, 1, 1, 0, 1, 0],
            [1, 0, 1, 1, 0, 0, 1]
        ];
        
        // Original Codeword c = [1, 0, 1, 1, 0, 0, 1]
        const c = [1, 0, 1, 1, 0, 0, 1];
        
        // Box-Muller transform for normally distributed noise
        function gaussianRandom() {
            let u = 0, v = 0;
            while(u === 0) u = Math.random();
            while(v === 0) v = Math.random();
            return Math.sqrt( -2.0 * Math.log( u ) ) * Math.cos( 2.0 * Math.PI * v );
        }

        function runSimulation() {
            const snrDb = parseFloat(snrInput.value);
            const snrLinear = Math.pow(10, snrDb / 10);
            const R = 4/7; // Code Rate
            // Noise variance sigma^2 calculation for BPSK: sigma^2 = 1 / (2 * R * SNR)
            const sigma = Math.sqrt(1 / (2 * R * snrLinear));

            // BPSK Modulate: 0 -> +1, 1 -> -1
            const txSymbols = c.map(bit => bit === 0 ? 1 : -1);
            
            txSignalList.innerHTML = txSymbols.map((sym, index) => 
                `<div class="bit-cell">x<sub>${index+1}</sub> = ${sym > 0 ? '+1' : '-1'}</div>`
            ).join('');

            // Channel: Add AWGN
            const rxSymbols = txSymbols.map(x => x + sigma * gaussianRandom());
            
            rxSignalList.innerHTML = rxSymbols.map((y, index) => {
                // If the sign flipped due to noise, highlight it
                const signFlipped = (y > 0 && txSymbols[index] < 0) || (y < 0 && txSymbols[index] > 0);
                return `<div class="bit-cell" style="color: ${signFlipped ? '#ef4444' : '#10b981'}; border-color: ${signFlipped ? '#ef4444' : 'var(--border-color)'}">${y.toFixed(2)}</div>`;
            }).join('');

            // Calculate initial LLRs: LLR = 2 * y / sigma^2
            const llrs = rxSymbols.map(y => (2 * y) / (sigma * sigma));

            // Render the initial Dynamic Tanner Graph skeleton
            renderDynamicTanner(H, llrs);

            const decodedBitsList = document.getElementById('decodedBitsList');
            const syndromeResult = document.getElementById('syndromeResult');

            if (decodedBitsList && syndromeResult) {
                // Clear any previous animations globally
                if (window.ldpcAnimTimeout) clearTimeout(window.ldpcAnimTimeout);
                // Start animated Soft Decoding
                animateMinSumDecode(llrs, H, 5, decodedBitsList, syndromeResult, c);
            }
        }

        function renderDynamicTanner(H, llrs) {
            vnLayer.innerHTML = '';
            cnLayer.innerHTML = '';
            edgesSvg.innerHTML = '';

            const numVNs = llrs.length;
            const numCNs = H.length;

            // Generate VN DOM elements
            for(let i=0; i<numVNs; i++) {
                const llr = llrs[i];
                const isPos = llr > 0;
                const div = document.createElement('div');
                div.className = 'vn-node';
                div.id = `vn-${i}`;
                div.innerHTML = `V<sub>${i+1}</sub><div class="llr-val ${isPos ? 'llr-positive' : 'llr-negative'}">${llr.toFixed(1)}</div>`;
                vnLayer.appendChild(div);
            }

            // Generate CN DOM elements
            for(let j=0; j<numCNs; j++) {
                const div = document.createElement('div');
                div.className = 'cn-node';
                div.id = `cn-${j}`;
                div.style.flexDirection = 'column';
                div.innerHTML = `C<sub>${j+1}</sub><div class="cn-val" style="font-size:0.6rem; margin-top:2px; color:var(--accent);"></div>`;
                cnLayer.appendChild(div);
            }

            // Draw Parity Check connections after DOM is painted
            setTimeout(() => {
                const vnNodes = vnLayer.querySelectorAll('.vn-node');
                const cnNodes = cnLayer.querySelectorAll('.cn-node');
                const svgRect = edgesSvg.getBoundingClientRect();

                edgesSvg.innerHTML = '';

                for(let j=0; j<numCNs; j++) {
                    for(let i=0; i<numVNs; i++) {
                        if(H[j][i] === 1) {
                            const vRect = vnNodes[i].getBoundingClientRect();
                            const cRect = cnNodes[j].getBoundingClientRect();
                            
                            const x1 = vRect.left + vRect.width/2 - svgRect.left;
                            const y1 = vRect.bottom - svgRect.top;
                            const x2 = cRect.left + cRect.width/2 - svgRect.left;
                            const y2 = cRect.top - svgRect.top;

                            const lineBg = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                            lineBg.setAttribute('x1', x1);
                            lineBg.setAttribute('y1', y1);
                            lineBg.setAttribute('x2', x2);
                            lineBg.setAttribute('y2', y2);
                            lineBg.setAttribute('class', 'svg-edge-bg');
                            edgesSvg.appendChild(lineBg);

                            const lineFlow = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                            lineFlow.setAttribute('x1', x1);
                            lineFlow.setAttribute('y1', y1);
                            lineFlow.setAttribute('x2', x2);
                            lineFlow.setAttribute('y2', y2);
                            lineFlow.setAttribute('id', `edge-flow-${i}-${j}`);
                            lineFlow.setAttribute('class', 'svg-edge-flow');
                            edgesSvg.appendChild(lineFlow);
                        }
                    }
                }
            }, 50);
        }

        // Initialize on load
        runSimulation();
        
        window.addEventListener('resize', () => {
            transmitBtn.click();
        });

        // Min-Sum Algorithm Animation Engine
        function animateMinSumDecode(rx_llrs, H_matrix, maxIters, decodedBitsList, syndromeResult, c_orig) {
            const numVNs = rx_llrs.length;
            const numCNs = H_matrix.length;
            
            syndromeResult.innerHTML = `Decoding...`;
            syndromeResult.style.backgroundColor = 'rgba(255,255,255,0.05)';
            syndromeResult.style.borderColor = 'var(--border-color)';
            decodedBitsList.innerHTML = `<span style="color:var(--text-secondary)">Waiting for iterations...</span>`;
            
            let M_vc = Array.from({length: numVNs}, () => new Array(numCNs).fill(0));
            let M_cv = Array.from({length: numCNs}, () => new Array(numVNs).fill(0));
            
            // Initialization Phase
            for(let i=0; i<numVNs; i++) {
                for(let j=0; j<numCNs; j++) {
                    if (H_matrix[j][i] === 1) M_vc[i][j] = rx_llrs[i];
                }
            }

            let iter = 0;

            function v2c_phase() {
                if (iter >= maxIters) {
                    finishDecode(rx_llrs.map(l => l > 0 ? 0 : 1), true);
                    return;
                }
                
                syndromeResult.innerHTML = `Iteration <span style="color:var(--accent)">${iter+1}</span>: V-Nodes passing LLR to C-Nodes...`;
                
                for(let i=0; i<numVNs; i++) {
                    for(let j=0; j<numCNs; j++) {
                        if (H_matrix[j][i] === 1) {
                            let edge = document.getElementById(`edge-flow-${i}-${j}`);
                            if(edge) edge.setAttribute('class', 'svg-edge-flow flow-v2c');
                        }
                    }
                }

                // Predict what CN will compute to show it visually after a short delay
                for(let j=0; j<numCNs; j++) {
                    let cnDiv = document.getElementById(`cn-${j}`);
                    if(cnDiv) {
                        let cValDiv = cnDiv.querySelector('.cn-val');
                        let min_val = Infinity;
                        let sign_prod = 1;
                        for(let i=0; i<numVNs; i++) {
                            if(H_matrix[j][i]===1) {
                                let val = M_vc[i][j];
                                sign_prod *= val > 0 ? 1 : (val < 0 ? -1 : 1);
                                if(Math.abs(val) < min_val) min_val = Math.abs(val);
                            }
                        }
                        if(cValDiv) cValDiv.textContent = `Receiving...`;
                        setTimeout(() => {
                            if(cValDiv) cValDiv.textContent = `MinSum: ${(sign_prod * min_val).toFixed(1)}`;
                        }, 600);
                    }
                }

                window.ldpcAnimTimeout = setTimeout(c2v_phase, 1500);
            }

            function c2v_phase() {
                syndromeResult.innerHTML = `Iteration <span style="color:var(--node-active)">${iter+1}</span>: C-Nodes returning Min-Sum to V-Nodes...`;

                // Update M_cv
                for(let j=0; j<numCNs; j++) {
                    for(let i=0; i<numVNs; i++) {
                        if (H_matrix[j][i] === 1) {
                            let signProd = 1;
                            let minMag = Infinity;
                            for(let v_prime=0; v_prime<numVNs; v_prime++) {
                                if (H_matrix[j][v_prime] === 1 && v_prime !== i) {
                                    const val = M_vc[v_prime][j];
                                    signProd *= val > 0 ? 1 : (val < 0 ? -1 : 1);
                                    minMag = Math.min(minMag, Math.abs(val));
                                }
                            }
                            M_cv[j][i] = signProd * minMag; 
                        }
                    }
                }

                // Show C2V animation
                for(let i=0; i<numVNs; i++) {
                    for(let j=0; j<numCNs; j++) {
                        if (H_matrix[j][i] === 1) {
                            let edge = document.getElementById(`edge-flow-${i}-${j}`);
                            if(edge) edge.setAttribute('class', 'svg-edge-flow flow-c2v');
                        }
                    }
                }

                // Update VNs mathematically
                setTimeout(() => {
                    let L_app = new Array(numVNs).fill(0);
                    for(let i=0; i<numVNs; i++) {
                        let sum_M_cv = 0;
                        for(let j=0; j<numCNs; j++) {
                            if (H_matrix[j][i] === 1) sum_M_cv += M_cv[j][i];
                        }
                        L_app[i] = rx_llrs[i] + sum_M_cv;
                        
                        let vnDiv = document.getElementById(`vn-${i}`);
                        if(vnDiv) {
                            let llrDiv = vnDiv.querySelector('.llr-val');
                            if(llrDiv) {
                                llrDiv.textContent = L_app[i].toFixed(1);
                                llrDiv.className = `llr-val ${L_app[i] > 0 ? 'llr-positive' : 'llr-negative'}`;
                            }
                        }

                        // Prepare M_vc for next iter
                        for(let j=0; j<numCNs; j++) {
                            if (H_matrix[j][i] === 1) {
                                M_vc[i][j] = rx_llrs[i] + sum_M_cv - M_cv[j][i];
                            }
                        }
                    }

                    // Check Syndrome
                    let c_hat = L_app.map(llr => llr > 0 ? 0 : 1);
                    let S_sum = 0;
                    for(let j=0; j<numCNs; j++) {
                        let s = 0;
                        for(let i=0; i<numVNs; i++) s ^= (H_matrix[j][i] * c_hat[i]);
                        S_sum += s;
                    }
                    
                    if (S_sum === 0) {
                        finishDecode(c_hat, false);
                    } else {
                        iter++;
                        window.ldpcAnimTimeout = setTimeout(v2c_phase, 1500);
                    }
                }, 800);
            }

            function finishDecode(final_c, hitMax) {
                // Clear flow lines
                for(let i=0; i<numVNs; i++) {
                    for(let j=0; j<numCNs; j++) {
                        let edge = document.getElementById(`edge-flow-${i}-${j}`);
                        if(edge) edge.setAttribute('class', 'svg-edge-flow'); // Back to invisible
                    }
                }
                
                decodedBitsList.innerHTML = final_c.map((bit, index) => {
                    const isError = bit !== c_orig[index];
                    return `<div class="bit-cell" style="color: ${isError ? '#ef4444' : '#10b981'}; border-color: ${isError ? '#ef4444' : 'var(--border-color)'}">ĉ<sub>${index+1}</sub> = ${bit}</div>`;
                }).join('');

                const S = H_matrix.map(row => {
                    let sum = 0;
                    for(let i = 0; i < final_c.length; i++) {
                        sum += row[i] * final_c[i];
                    }
                    return sum % 2;
                });
                
                const isSyndromeZero = S.every(val => val === 0);
                let numErrors = 0;
                for(let k=0; k<final_c.length; k++){
                    if(final_c[k] !== c_orig[k]) numErrors++;
                }
                
                if (isSyndromeZero && numErrors === 0) {
                    syndromeResult.innerHTML = `S = [${S.join(', ')}]<sup>T</sup><br><span style="color: #10b981; margin-top: 0.5rem; display: inline-block;">Decoded Passed! (Syndrome All Zero & Matches TX in Iteration ${iter+1})</span>`;
                    syndromeResult.style.backgroundColor = 'rgba(16, 185, 129, 0.1)';
                    syndromeResult.style.borderColor = 'rgba(16, 185, 129, 0.5)';
                } else if (isSyndromeZero && numErrors > 0) {
                    // Undetected error block: Syndrome is valid, but it converged to a WRONG codeword
                    syndromeResult.innerHTML = `S = [${S.join(', ')}]<sup>T</sup><br><span style="color: #f59e0b; margin-top: 0.5rem; display: inline-block;">Undetected Error! (Syndrome Zero but ${numErrors} bits incorrect)</span>`;
                    syndromeResult.style.backgroundColor = 'rgba(245, 158, 11, 0.1)';
                    syndromeResult.style.borderColor = 'rgba(245, 158, 11, 0.5)';
                } else {
                    syndromeResult.innerHTML = `S = [${S.join(', ')}]<sup>T</sup><br><span style="color: #ef4444; margin-top: 0.5rem; display: inline-block;">Errors Detected! (Failed after ${maxIters} iterations)</span>`;
                    syndromeResult.style.backgroundColor = 'rgba(239, 68, 68, 0.1)';
                    syndromeResult.style.borderColor = 'rgba(239, 68, 68, 0.5)';
                }
            }

            // Start first iteration animation after layout paints
            window.ldpcAnimTimeout = setTimeout(v2c_phase, 100);
        }

        // --- BER Waterfall Simulation ---
        const berCtx = document.getElementById('berChart');
        const simulateBerBtn = document.getElementById('simulateBerBtn');
        let berChartInstance = null;

        if (simulateBerBtn && berCtx) {
            simulateBerBtn.addEventListener('click', () => {
                simulateBerBtn.textContent = "Simulating... Please wait.";
                simulateBerBtn.disabled = true;

                // SetTimeout allows UI to repaint text before heavy computation blocks thread
                setTimeout(() => {
                    const snrs = [];
                    for(let snr = -10; snr <= 12; snr += 1) snrs.push(snr);
                    
                    const uncodedBerData = [];
                    const codedBerData = [];

                    const numBlocks = 10000;
                    const R = 4/7;

                    for (let snrDb of snrs) {
                        const snrLinear = Math.pow(10, snrDb / 10);
                        const sigmaCoded = Math.sqrt(1 / (2 * R * snrLinear));
                        const sigmaUncoded = Math.sqrt(1 / (2 * snrLinear));

                        let uncodedErrors = 0;
                        let codedErrors = 0;
                        const numInfoBits = 4;
                        let totalInfoBits = numBlocks * numInfoBits;

                        for (let b = 0; b < numBlocks; b++) {
                            // Fixed test vector [1,0,1,1,0,0,1] - info is first 4 bits
                            const txBits = [1, 0, 1, 1, 0, 0, 1]; 
                            const rxBits = [];
                            
                            // Emulate AWGN Channel for Coded
                            const rx_llrs = [];
                            for(let i=0; i<7; i++) {
                                const symbol = txBits[i] === 0 ? 1 : -1;
                                const rxSymbol = symbol + sigmaCoded * gaussianRandom();
                                rx_llrs.push((2 * rxSymbol) / (sigmaCoded * sigmaCoded));
                            }
                            
                            // Soft Decision Decoding (Min-Sum BP)
                            const c_hat = minSumDecode(rx_llrs, H, 5);
                            
                            // Compare Info bits (0 to 3)
                            for(let i=0; i<4; i++) {
                                if (c_hat[i] !== txBits[i]) codedErrors++;
                            }

                            // Emulate AWGN for Uncoded BPSK
                            for(let i=0; i<4; i++) {
                                const symbol = txBits[i] === 0 ? 1 : -1;
                                const rxSymbol = symbol + sigmaUncoded * gaussianRandom();
                                const bit = rxSymbol > 0 ? 0 : 1;
                                if (bit !== txBits[i]) uncodedErrors++;
                            }
                        }
                        
                        // Limit floor to 1e-4 for plot visualization
                        uncodedBerData.push(Math.max(uncodedErrors / totalInfoBits, 1e-4));
                        codedBerData.push(Math.max(codedErrors / totalInfoBits, 1e-4));
                    }

                    renderBerChart(snrs, uncodedBerData, codedBerData);
                    
                    simulateBerBtn.textContent = "Run Simulation (10,000 blocks)";
                    simulateBerBtn.disabled = false;
                }, 50);
            });
        }

        function renderBerChart(labels, uncodedData, codedData) {
            if (typeof Chart === 'undefined') {
                console.error("Chart.js not loaded.");
                return;
            }

            if (berChartInstance) {
                berChartInstance.destroy();
            }

            Chart.defaults.color = "#94a3b8";
            Chart.defaults.font.family = "'JetBrains Mono', monospace";

            berChartInstance = new Chart(berCtx, {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [
                        {
                            label: 'Uncoded BPSK',
                            data: uncodedData,
                            borderColor: '#94a3b8',
                            backgroundColor: '#94a3b8',
                            borderDash: [5, 5],
                            pointRadius: 3,
                            borderWidth: 2,
                            tension: 0.1
                        },
                        {
                            label: 'Coded (7,4) LDPC (Soft Min-Sum, 5 Iters)',
                            data: codedData,
                            borderColor: '#38bdf8',
                            backgroundColor: '#38bdf8',
                            pointRadius: 4,
                            borderWidth: 3,
                            tension: 0.1
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        x: {
                            title: {
                                display: true,
                                text: 'SNR (E_b/N_0) [dB]',
                                color: '#e2e8f0',
                                font: { weight: 'bold' }
                            },
                            grid: { color: 'rgba(255, 255, 255, 0.05)' }
                        },
                        y: {
                            type: 'logarithmic',
                            title: {
                                display: true,
                                text: 'Bit Error Rate (BER)',
                                color: '#e2e8f0',
                                font: { weight: 'bold' }
                            },
                            min: 1e-4,
                            max: 1,
                            grid: { color: 'rgba(255, 255, 255, 0.05)' }
                        }
                    },
                    plugins: {
                        legend: {
                            labels: { color: '#e2e8f0' }
                        },
                        tooltip: {
                            mode: 'index',
                            intersect: false,
                        }
                    }
                }
            });
        }
    }

    // --- Polar Code N=32 CA-SCL Simulation ---
        const polarSnrInput = document.getElementById('polarSnrInput');
        const polarSnrDisplay = document.getElementById('polarSnrDisplay');
        const polarTransmitBtn = document.getElementById('polarTransmitBtn');
        const polarPayloadInput = document.getElementById('polarPayloadInput');
        const polarListSize = document.getElementById('polarListSize');
        
        const polarTxLog = document.getElementById('polarTxLog');
        const polarRxLog = document.getElementById('polarRxLog');
        const polarSclLog = document.getElementById('polarSclLog');

        // N=32 Reliability Sequence (TS 38.212)
        const relSeq32 = [0, 1, 2, 4, 8, 16, 3, 5, 6, 9, 10, 17, 12, 18, 20, 24, 7, 11, 13, 14, 19, 21, 22, 25, 26, 28, 15, 23, 27, 29, 30, 31];
        const K = 18; // 12 Payload + 6 CRC
        const infoIndices = relSeq32.slice(32 - K);
        const frozenIndices = relSeq32.slice(0, 32 - K);
        const isInfo = new Array(32).fill(false);
        infoIndices.forEach(i => isInfo[i] = true);

        // CRC-6 Function: D^6 + D^5 + 1
        function calcCRC6(payloadBits) {
            let poly = [1, 1, 0, 0, 0, 0, 1];
            let data = [...payloadBits, 0, 0, 0, 0, 0, 0];
            for(let i=0; i<payloadBits.length; i++) {
                if(data[i] === 1) {
                    for(let j=0; j<poly.length; j++) {
                        data[i+j] ^= poly[j];
                    }
                }
            }
            return data.slice(payloadBits.length);
        }

        // Recursive Kronecker Polar Encoder
        function polarEncode(u) {
            if (u.length === 1) return [...u];
            let x = [...u];
            let N = x.length;
            for(let m = 2; m <= N; m *= 2) {
                let half = m / 2;
                for(let i = 0; i < N; i += m) {
                    for(let j = 0; j < half; j++) {
                        x[i + j] = x[i + j] ^ x[i + j + half];
                    }
                }
            }
            return x;
        }

        // Recursive SC LLR Calculation
        function calcLLR(y, u, phi) {
            if (y.length === 1) return y[0];
            let half = y.length / 2;
            let y_top = y.slice(0, half);
            let y_bot = y.slice(half);
            
            if (phi < half) {
                let l_next = new Array(half);
                for(let i=0; i<half; i++) {
                    l_next[i] = Math.sign(y_top[i]) * Math.sign(y_bot[i]) * Math.min(Math.abs(y_top[i]), Math.abs(y_bot[i]));
                }
                return calcLLR(l_next, u, phi); 
            } else {
                let l_next = new Array(half);
                let u_top = u.slice(0, half);
                let u_top_enc = polarEncode(u_top);
                for(let i=0; i<half; i++) {
                    l_next[i] = y_bot[i] + (u_top_enc[i] === 0 ? y_top[i] : -y_top[i]);
                }
                return calcLLR(l_next, u.slice(half), phi - half);
            }
        }

        if (polarSnrInput && polarTransmitBtn) {
            polarSnrInput.addEventListener('input', (e) => {
                polarSnrDisplay.textContent = `${parseFloat(e.target.value).toFixed(1)} dB`;
            });

            polarTransmitBtn.addEventListener('click', () => {
                const snrDb = parseFloat(polarSnrInput.value);
                const snrLinear = Math.pow(10, snrDb / 10);
                const R = K / 32; // 18 / 32
                const sigma = Math.sqrt(1 / (2 * R * snrLinear));
                const L_size = parseInt(polarListSize.value);

                // 1. Process Payload & CRC
                let payloadStr = polarPayloadInput.value.replace(/[^01]/g, '').padEnd(12, '0').slice(0, 12);
                polarPayloadInput.value = payloadStr; // Format back
                const payloadBits = payloadStr.split('').map(Number);
                const crcBits = calcCRC6(payloadBits);
                const combinedInfo = [...payloadBits, ...crcBits];
                
                // 2. Map to u vector
                let u = new Array(32).fill(0);
                let infoPtr = 0;
                for(let i=0; i<32; i++) {
                    if (isInfo[i]) u[i] = combinedInfo[infoPtr++];
                }
                
                // 3. Encoded Codeword x
                const x = polarEncode(u);
                
                let txLogs = `<strong>[Payload]</strong> A = [${payloadBits.join(',')}]<br>`;
                txLogs += `<strong>[CRC-6]</strong> calculated = [${crcBits.join(',')}]<br>`;
                txLogs += `<strong>[Input Array u]</strong> Length 32 (18 info, 14 frozen to 0)<br>`;
                txLogs += `u = [${u.join('')}]<br>`;
                txLogs += `<strong>[Encoded Codeword x = u · G₃₂]</strong><br>`;
                txLogs += `x = [${x.join('')}]<br>`;
                polarTxLog.innerHTML = txLogs;

                // 4. Channel
                const rxSymbols = [];
                const y_llrs = [];
                for (let i=0; i<32; i++) {
                    const symbol = x[i] === 0 ? 1 : -1;
                    const y = symbol + sigma * gaussianRandom();
                    rxSymbols.push(y);
                    y_llrs.push((2 * y) / (sigma * sigma));
                }

                let rxLogs = `<strong>[AWGN Noise added]</strong><br>`;
                rxLogs += `Received LLRs <span class="math">L(y)</span>: (Displaying first 8 for brevity)<br>`;
                rxLogs += `[` + y_llrs.slice(0, 8).map(v => v.toFixed(2)).join(', ') + ` ...]<br>`;
                polarRxLog.innerHTML = rxLogs;

                // 5. CA-SCL Decode
                let paths = [{ u: [], pm: 0 }];
                
                for(let phi=0; phi<32; phi++) {
                    let newPaths = [];
                    for(let p of paths) {
                        let current_llr = calcLLR(y_llrs, p.u, phi);
                        
                        if (isInfo[phi]) {
                            // Spawn 2 paths
                            newPaths.push({ u: [...p.u, 0], pm: p.pm + (current_llr < 0 ? Math.abs(current_llr) : 0) });
                            newPaths.push({ u: [...p.u, 1], pm: p.pm + (current_llr >= 0 ? Math.abs(current_llr) : 0) });
                        } else {
                            // Frozen bit is 0
                            newPaths.push({ u: [...p.u, 0], pm: p.pm + (current_llr < 0 ? Math.abs(current_llr) : 0) });
                        }
                    }
                    
                    // Prune to List Size L
                    newPaths.sort((a,b) => a.pm - b.pm);
                    paths = newPaths.slice(0, L_size);
                }
                
                // CA CRC verification animation
                const polarPathVisualizer = document.getElementById('polarPathVisualizer');
                polarPathVisualizer.innerHTML = '';

                paths.forEach((p, idx) => {
                    const item = document.createElement('div');
                    item.className = 'path-item';
                    item.id = `scl-path-${idx}`;
                    item.style.animationDelay = `${idx * 0.1}s`;
                    
                    let decodedInfo = [];
                    for(let k=0; k<32; k++) {
                        if (isInfo[k]) decodedInfo.push(p.u[k]);
                    }
                    let decPayload = decodedInfo.slice(0, 12).join('');
                    let decCrc = decodedInfo.slice(12, 18).join('');
                    
                    item.innerHTML = `
                        <div class="path-info">
                            <span><strong>Rank ${idx+1}</strong></span>
                            <span>PM: ${p.pm.toFixed(2)}</span>
                            <span style="color:var(--text-secondary);">A: ${decPayload}</span>
                            <span style="color:var(--text-secondary);">CRC: ${decCrc}</span>
                        </div>
                        <div class="path-status" id="scl-status-${idx}">Waiting</div>
                    `;
                    polarPathVisualizer.appendChild(item);
                });

                let sclLogs = `<strong>[SCL Decoding Complete]</strong> ${L_size} paths pruned and retained.<br>Commencing CA-SCL CRC-6 sweep...<br>`;
                polarSclLog.innerHTML = sclLogs;

                let currentIndex = 0;
                let bestPath = null;
                
                polarTransmitBtn.disabled = true;
                polarTransmitBtn.textContent = "Scanning Paths...";
                polarTransmitBtn.style.opacity = '0.5';

                function finalizeScan(bestP) {
                    if (bestP) {
                        sclLogs += `<br><span style="color:#a855f7; font-weight:bold; font-size:1.1rem;">🎉 Recovery Successful! (Path Rank ${bestP.idx})</span><br>`;
                        sclLogs += `Final Payload: <strong style="color:var(--accent); font-size:1.2rem; display:inline-block; margin-top:0.5rem; letter-spacing:2px;">${bestP.payload.join('')}</strong>`;
                    } else {
                        sclLogs += `<br><span style="color:#ef4444; font-weight:bold; font-size:1.1rem;">💀 Decode Failed. All ${L_size} surviving paths failed CRC.</span>`;
                    }
                    polarSclLog.innerHTML = sclLogs;
                    
                    // Re-enable button after animation
                    polarTransmitBtn.disabled = false;
                    polarTransmitBtn.textContent = "Encode & CA-SCL Decode";
                    polarTransmitBtn.style.opacity = '1';
                }

                function scanNextPath() {
                    if (currentIndex >= paths.length) {
                        finalizeScan(bestPath);
                        return;
                    }

                    const idx = currentIndex;
                    const pathElem = document.getElementById(`scl-path-${idx}`);
                    const statusElem = document.getElementById(`scl-status-${idx}`);
                    const p = paths[idx];
                    
                    // Mark as scanning
                    pathElem.classList.add('scanning');
                    statusElem.textContent = "Verifying...";
                    statusElem.style.color = "#a855f7";

                    setTimeout(() => {
                        let decodedInfo = [];
                        for(let k=0; k<32; k++) {
                            if (isInfo[k]) decodedInfo.push(p.u[k]);
                        }
                        let decPayload = decodedInfo.slice(0, 12);
                        let decCrc = decodedInfo.slice(12, 18);
                        let testCrc = calcCRC6(decPayload);
                        let pass = decCrc.join('') === testCrc.join('');

                        pathElem.classList.remove('scanning');
                        
                        if (pass) {
                            pathElem.classList.add('passed');
                            statusElem.textContent = "CRC Passed";
                            bestPath = { payload: decPayload, pm: p.pm, idx: idx+1 };
                            
                            // Dim remaining paths visually
                            for(let j=idx+1; j<paths.length; j++) {
                                document.getElementById(`scl-status-${j}`).textContent = "Skipped";
                                document.getElementById(`scl-path-${j}`).style.opacity = '0.3';
                            }
                            finalizeScan(bestPath);
                        } else {
                            pathElem.classList.add('failed');
                            statusElem.textContent = "CRC Failed";
                            currentIndex++;
                            scanNextPath();
                        }
                    }, 500); // 500ms delay per scan
                }

                // Start scan after slightly delaying for initial DOM render
                setTimeout(scanNextPath, 400);
            });
            
            setTimeout(() => polarTransmitBtn.click(), 100);
        }
        // --- Rate Matching Circular Buffer ---
        const rmNcb = document.getElementById('rmNcb');
        const rmE = document.getElementById('rmE');
        const rmRv = document.getElementById('rmRv');
        const rmSnrInput = document.getElementById('rmSnrInput');
        const rmSnrDisplay = document.getElementById('rmSnrDisplay');
        const rmRunBtn = document.getElementById('rmRunBtn');
        const rmClearBtn = document.getElementById('rmClearBtn');
        const rmCircleContainer = document.getElementById('rmCircleContainer');
        const rmOutputList = document.getElementById('rmOutputList');
        const rmRxBufferDisplay = document.getElementById('rmRxBufferDisplay');
        const rmStats = document.getElementById('rmStats');

        let rmAnimTimeout = null;
        let rxAccumulatedLLR = []; // The HARQ combination buffer

        if (rmRunBtn) {
            rmSnrInput.addEventListener('input', (e) => {
                rmSnrDisplay.textContent = parseFloat(e.target.value).toFixed(1) + " dB";
            });

            rmClearBtn.addEventListener('click', () => {
                rxAccumulatedLLR = [];
                rmRxBufferDisplay.innerHTML = '';
                rmStats.innerHTML = 'RX Buffer Cleared. Waiting for transmission...';
            });

            rmRunBtn.addEventListener('click', () => {
                if(rmAnimTimeout) clearTimeout(rmAnimTimeout);
                
                const Ncb = parseInt(rmNcb.value);
                const E = parseInt(rmE.value);
                const RV = parseInt(rmRv.value);
                const snrDb = parseFloat(rmSnrInput.value);

                // Initialize structural arrays if needed
                if (rxAccumulatedLLR.length !== Ncb) {
                    rxAccumulatedLLR = new Array(Ncb).fill(0);
                    rmRxBufferDisplay.innerHTML = '';
                }

                // Start offset based on RV
                let k0 = 0;
                if (RV === 1) k0 = Math.floor(Ncb * 0.25);
                else if (RV === 2) k0 = Math.floor(Ncb * 0.5);
                else if (RV === 3) k0 = Math.floor(Ncb * 0.75);

                // Generate pseudo-random bit stream for the buffer (simulating encoded output)
                // Use deterministic pattern linked to indices so it stays identical across transmissions
                const bufferBits = Array.from({length: Ncb}, (_, i) => (i * 7 + 3) % 2);

                // Render Circular Buffer
                rmCircleContainer.innerHTML = '';
                const radius = 120;
                const center = 150;
                
                const nodes = [];
                for(let i=0; i<Ncb; i++) {
                    const angle = (i / Ncb) * 2 * Math.PI - Math.PI / 2;
                    const x = center + radius * Math.cos(angle);
                    const y = center + radius * Math.sin(angle);
                    
                    const node = document.createElement('div');
                    node.className = 'rm-node';
                    node.id = `rm-node-${i}`;
                    node.style.left = `${x}px`;
                    node.style.top = `${y}px`;
                    node.textContent = bufferBits[i];
                    
                    if (i === k0) {
                        node.classList.add('rm-start-node');
                        const label = document.createElement('div');
                        label.className = 'rm-pointer';
                        label.textContent = `RV${RV}`;
                        label.style.left = `${center + (radius + 28) * Math.cos(angle)}px`;
                        label.style.top = `${center + (radius + 28) * Math.sin(angle)}px`;
                        rmCircleContainer.appendChild(label);
                    }

                    rmCircleContainer.appendChild(node);
                    nodes.push(node);
                }

                rmOutputList.innerHTML = '';
                rmStats.innerHTML = 'Transmitting...';
                
                let extracted = 0;
                let currentIndex = k0;

                const snrLinear = Math.pow(10, snrDb / 10);
                const sigma = Math.sqrt(1 / (2 * snrLinear)); // BPSK base

                function updateRxBufferVis() {
                    rmRxBufferDisplay.innerHTML = rxAccumulatedLLR.map((llr, i) => {
                        let intensity = Math.min(Math.abs(llr) / 10, 1);
                        let color = llr > 0 ? `rgba(16, 185, 129, ${0.2 + intensity*0.8})` : `rgba(239, 68, 68, ${0.2 + intensity*0.8})`;
                        if (llr === 0) color = "rgba(255,255,255,0.05)";
                        return `<div style="width: 10px; height: 30px; background: ${color}; flex-grow: 1; border-radius: 2px;" title="idx ${i}: ${llr.toFixed(2)}"></div>`;
                    }).join('');
                }

                function finalizeHarq() {
                    updateRxBufferVis();
                    
                    let errs = 0;
                    for(let i=0; i<Ncb; i++) {
                        let expectedBit = bufferBits[i];
                        let receivedBit = rxAccumulatedLLR[i] > 0 ? 0 : 1;
                        if (expectedBit !== receivedBit) errs++;
                        if (rxAccumulatedLLR[i] === 0) errs += 0.5; // Un-transmitted bits are guesses
                    }
                    
                    // Simple simulated decoding threshold (e.g. Code tolerates ~10% uncertainty)
                    let passThreshold = Math.ceil(Ncb * 0.1); 
                    
                    rmStats.innerHTML = `Transmission Block Complete! (E=${E})<br>
                        <strong>Errors in RX Buffer:</strong> ${Math.floor(errs)} / ${Ncb}<br>`;
                        
                    if (errs <= passThreshold) {
                        rmStats.innerHTML += `<span style="color: #10b981; font-size: 1.1em; display:inline-block; margin-top:0.5rem;">🎉 Decode Successful! (Combined LLRs are strong)</span>`;
                    } else {
                        rmStats.innerHTML += `<span style="color: #ef4444; font-size: 1.1em; display:inline-block; margin-top:0.5rem;">❌ Decode Failed! (Too noisy or lacking bits.<br>Try <strong>sending a different RV</strong> to combine!)</span>`;
                    }

                    rmRunBtn.disabled = false;
                    rmRunBtn.style.opacity = '1';
                }

                updateRxBufferVis();

                function extractNextBit() {
                    if (extracted >= E) {
                        finalizeHarq();
                        return;
                    }

                    nodes.forEach(n => n.classList.remove('active-extract'));
                    const node = document.getElementById(`rm-node-${currentIndex}`);
                    if(node) node.classList.add('active-extract');

                    // Extract and add AWGN
                    const bit = bufferBits[currentIndex];
                    const symbol = bit === 0 ? 1 : -1;
                    
                    let u = 0, v = 0;
                    while(u === 0) u = Math.random();
                    while(v === 0) v = Math.random();
                    const noise = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v) * sigma;
                    
                    const received = symbol + noise;
                    const llr = (2 * received) / (sigma * sigma);
                    
                    // HARQ COMBINING! Chase/IR magic happens here
                    rxAccumulatedLLR[currentIndex] += llr;

                    const bitElem = document.createElement('div');
                    bitElem.className = 'bit-cell';
                    bitElem.style.borderColor = '#a855f7';
                    bitElem.style.color = '#e2e8f0';
                    bitElem.style.padding = '0.2rem 0.4rem';
                    bitElem.style.animation = 'fadeUpIn 0.3s forwards';
                    bitElem.innerHTML = `<strong style="color:#a855f7">${bit}</strong>`;
                    rmOutputList.appendChild(bitElem);

                    currentIndex = (currentIndex + 1) % Ncb;
                    extracted++;
                    
                    if (extracted % 4 === 0) updateRxBufferVis(); // update UI less frequently for performance
                    
                    rmAnimTimeout = setTimeout(extractNextBit, 40); // Fast animation
                }

                rmRunBtn.disabled = true;
                rmRunBtn.style.opacity = '0.5';
                rmAnimTimeout = setTimeout(extractNextBit, 300);
            });
            
            // Wait for window rendering, then set up initial visuals
            setTimeout(() => {
                if (document.getElementById('ratematching-tab').classList.contains('active')) {
                    rmRunBtn.click();
                } else {
                    rmNcb.dispatchEvent(new Event('change'));
                }
            }, 800);
        }
});
