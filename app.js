const editor = document.getElementById('code-editor');
const terminal = document.getElementById('terminal');
const autoBox = document.getElementById('autocomplete-box');

// ১. Default Code Load
const defaultCode = `#include <stdio.h>

int main() {
    // Write C code here
    printf("Start small. Ship something.");

    return 0;
}`;

// ২. LocalStorage Save/Load
editor.value = localStorage.getItem('userCode') || defaultCode;
editor.addEventListener('input', () => {
    localStorage.setItem('userCode', editor.value);
    validateCode();
});

// ৩. Real-time Error Validation
function validateCode() {
    const code = editor.value;
    // ছোটখাটো সিনট্যাক্স ভুল চেক (যেমন সেমিকোলন ছাড়া লাইন)
    const lines = code.split('\n');
    let hasError = false;
    lines.forEach(line => {
        if(line.includes(';') && !line.trim().endsWith(';') && !line.includes('}')) {
            hasError = true;
        }
    });
    editor.style.borderColor = hasError ? '#ef4444' : '#374151';
}

// ৪. Auto Suggest Variables
editor.addEventListener('keyup', (e) => {
    const cursor = editor.selectionStart;
    const text = editor.value.substring(0, cursor);
    const lastWord = text.split(/[^a-zA-Z0-9_]/).pop();

    if (lastWord.length > 0) {
        const vars = [...new Set(editor.value.match(/\b(int|char)\s+([a-zA-Z_][a-zA-Z0-9_]*)/g))].map(v => v.split(' ')[1]);
        const matches = vars.filter(v => v.startsWith(lastWord));
        
        if (matches.length > 0 && lastWord.length >= 2) {
            autoBox.innerHTML = matches.map(m => `<div class="cursor-pointer hover:bg-gray-700 p-1">${m}</div>`).join('');
            autoBox.style.display = 'block';
        } else {
            autoBox.style.display = 'none';
        }
    } else {
        autoBox.style.display = 'none';
    }
});

// ৫. Run Button Action
document.getElementById('run-btn').onclick = () => {
    terminal.innerHTML = "Compiling...\n";
    setTimeout(() => {
        // এখানে আপনার আগের তৈরি করা VM Engine যুক্ত হবে
        // সংক্ষেপে আউটপুট দেখানোর জন্য:
        terminal.innerHTML += "Output: Start small. Ship something.";
    }, 800);
};
