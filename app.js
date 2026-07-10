// ============================================================================
// 1. C-LIKE LANGUAGE LEXER ENGINE
// ============================================================================
const TOKEN_SPECS = [
    { type: 'INT',       regex: /^int\b/ },
    { type: 'IF',        regex: /^if\b/ },
    { type: 'ELSE',      regex: /^else\b/ },
    { type: 'WHILE',     regex: /^while\b/ },
    { type: 'PRINT',     regex: /^print\b/ },
    { type: 'NUM',       regex: /^\d+/ },
    { type: 'ID',        regex: /^[a-zA-Z_][a-zA-Z0-9_]*/ },
    { type: 'EQ',        regex: /^==/ },
    { type: 'ASSIGN',    regex: /^=/ },
    { type: 'LT',        regex: /^</ },
    { type: 'GT',        regex: /^>/ },
    { type: 'PLUS',      regex: /^\+/ },
    { type: 'MINUS',     regex: /^-/ },
    { type: 'MUL',       regex: /^\*/ },
    { type: 'DIV',       regex: /^\// },
    { type: 'LPAREN',    regex: /^\(/ },
    { type: 'RPAREN',    regex: /^\)/ },
    { type: 'LBRACE',    regex: /^\{/ },
    { type: 'RBRACE',    regex: /^\}/ },
    { type: 'SEMICOLON', regex: /^;/ },
    { type: 'WS',        regex: /^\s+/ }
];

function lex(code) {
    let tokens = [];
    let pos = 0;
    while (pos < code.length) {
        let match = null;
        let chunk = code.substring(pos);
        for (let spec of TOKEN_SPECS) {
            let m = chunk.match(spec.regex);
            if (m) {
                match = m[0];
                if (spec.type !== 'WS') {
                    tokens.push({ type: spec.type, value: match });
                }
                pos += match.length;
                break;
            }
        }
        if (!match) {
            throw new Error(`Syntax Error: Unknown character "${code[pos]}" at index ${pos}`);
        }
    }
    return tokens;
}

// ============================================================================
// 2. PARSER ENGINE (AST Generator)
// ============================================================================
class Parser {
    constructor(tokens) {
        this.tokens = tokens;
        this.pos = 0;
    }

    peek() {
        return this.pos < this.tokens.length ? this.tokens[this.pos] : null;
    }

    consume(expectedType = null) {
        let tok = this.peek();
        if (!tok) throw new Error("Unexpected end of code logic.");
        if (expectedType && tok.type !== expectedType) {
            throw new Error(`Expected "${expectedType}", found "${tok.value}"`);
        }
        this.pos++;
        return tok;
    }

    parse() {
        let statements = [];
        while (this.peek() !== null) {
            statements.push(this.statement());
        }
        return statements;
    }

    statement() {
        let tok = this.peek();
        if (!tok) throw new Error("Unexpected end of statement blocks.");
        
        if (tok.type === 'INT') return this.declaration();
        if (tok.type === 'ID') return this.assignment();
        if (tok.type === 'IF') return this.ifStatement();
        if (tok.type === 'WHILE') return this.whileStatement();
        if (tok.type === 'PRINT') return this.printStatement();
        
        throw new Error(`Invalid syntax starting with "${tok.value}"`);
    }

    declaration() {
        this.consume('INT');
        let varName = this.consume('ID').value;
        this.consume('ASSIGN');
        let expression = this.expr();
        this.consume('SEMICOLON');
        return { type: 'DECL', name: varName, expr: expression };
    }

    assignment() {
        let varName = this.consume('ID').value;
        this.consume('ASSIGN');
        let expression = this.expr();
        this.consume('SEMICOLON');
        return { type: 'ASSIGN', name: varName, expr: expression };
    }

    ifStatement() {
        this.consume('IF');
        this.consume('LPAREN');
        let cond = this.expr();
        this.consume('RPAREN');
        let thenBranch = this.block();
        let elseBranch = null;
        if (this.peek() && this.peek().type === 'ELSE') {
            this.consume('ELSE');
            elseBranch = this.block();
        }
        return { type: 'IF', cond, thenBranch, elseBranch };
    }

    whileStatement() {
        this.consume('WHILE');
        this.consume('LPAREN');
        let cond = this.expr();
        this.consume('RPAREN');
        let body = this.block();
        return { type: 'WHILE', cond, body };
    }

    printStatement() {
        this.consume('PRINT');
        this.consume('LPAREN');
        let expression = this.expr();
        this.consume('RPAREN');
        this.consume('SEMICOLON');
        return { type: 'PRINT', expr: expression };
    }

    block() {
        this.consume('LBRACE');
        let statements = [];
        while (this.peek() && this.peek().type !== 'RBRACE') {
            statements.push(this.statement());
        }
        this.consume('RBRACE');
        return statements;
    }

    expr() {
        return this.equality();
    }

    equality() {
        let node = this.relational();
        while (this.peek() && this.peek().type === 'EQ') {
            let op = this.consume().type;
            node = { type: 'BINOP', op, left: node, right: this.relational() };
        }
        return node;
    }

    relational() {
        let node = this.term();
        while (this.peek() && (this.peek().type === 'LT' || this.peek().type === 'GT')) {
            let op = this.consume().type;
            node = { type: 'BINOP', op, left: node, right: this.term() };
        }
        return node;
    }

    term() {
        let node = this.factor();
        while (this.peek() && (this.peek().type === 'PLUS' || this.peek().type === 'MINUS')) {
            let op = this.consume().type;
            node = { type: 'BINOP', op, left: node, right: this.factor() };
        }
        return node;
    }

    factor() {
        let node = this.primary();
        while (this.peek() && (this.peek().type === 'MUL' || this.peek().type === 'DIV')) {
            let op = this.consume().type;
            node = { type: 'BINOP', op, left: node, right: this.primary() };
        }
        return node;
    }

    primary() {
        let tok = this.peek();
        if (!tok) throw new Error("Unexpected end of expression");
        if (tok.type === 'NUM') {
            this.consume();
            return { type: 'NUM', value: parseInt(tok.value, 10) };
        } else if (tok.type === 'ID') {
            this.consume();
            return { type: 'VAR', name: tok.value };
        } else if (tok.type === 'LPAREN') {
            this.consume('LPAREN');
            let node = this.expr();
            this.consume('RPAREN');
            return node;
        } else {
            throw new Error(`Unexpected symbol in expression: "${tok.value}"`);
        }
    }
}

// ============================================================================
// 3. CODE GENERATOR & ASSEMBLER
// ============================================================================
class CodeGenerator {
    constructor() {
        this.instructions = [];
        this.labelCount = 0;
    }

    newLabel() {
        this.labelCount++;
        return `L${this.labelCount}`;
    }

    emit(instr) {
        this.instructions.push(instr);
    }

    generate(ast) {
        for (let stmt of ast) {
            this.genStmt(stmt);
        }
        this.emit(['HALT']);
        return this.instructions;
    }

    genStmt(stmt) {
        if (stmt.type === 'DECL' || stmt.type === 'ASSIGN') {
            this.genExpr(stmt.expr);
            this.emit(['STORE', stmt.name]);
        } else if (stmt.type === 'PRINT') {
            this.genExpr(stmt.expr);
            this.emit(['PRINT']);
        } else if (stmt.type === 'IF') {
            this.genExpr(stmt.cond);
            let elseLabel = this.newLabel();
            let endLabel = this.newLabel();
            
            this.emit(['JZ', elseLabel]);
            for (let s of stmt.thenBranch) this.genStmt(s);
            this.emit(['JMP', endLabel]);
            this.emit(['LABEL', elseLabel]);
            if (stmt.elseBranch) {
                for (let s of stmt.elseBranch) this.genStmt(s);
            }
            this.emit(['LABEL', endLabel]);
        } else if (stmt.type === 'WHILE') {
            let startLabel = this.newLabel();
            let endLabel = this.newLabel();
            
            this.emit(['LABEL', startLabel]);
            this.genExpr(stmt.cond);
            this.emit(['JZ', endLabel]);
            for (let s of stmt.body) this.genStmt(s);
            this.emit(['JMP', startLabel]);
            this.emit(['LABEL', endLabel]);
        }
    }

    genExpr(expr) {
        if (expr.type === 'NUM') {
            this.emit(['PUSH', expr.value]);
        } else if (expr.type === 'VAR') {
            this.emit(['LOAD', expr.name]);
        } else if (expr.type === 'BINOP') {
            this.genExpr(expr.left);
            this.genExpr(expr.right);
            if (expr.op === 'PLUS') this.emit(['ADD']);
            else if (expr.op === 'MINUS') this.emit(['SUB']);
            else if (expr.op === 'MUL') this.emit(['MUL']);
            else if (expr.op === 'DIV') this.emit(['DIV']);
            else if (expr.op === 'LT') this.emit(['LT']);
            else if (expr.op === 'GT') this.emit(['GT']);
            else if (expr.op === 'EQ') this.emit(['EQ']);
        }
    }
}

function assemble(instructions) {
    let labelMap = {};
    let linearCode = [];
    let pc = 0;
    
    for (let instr of instructions) {
        if (instr[0] === 'LABEL') {
            labelMap[instr[1]] = pc;
        } else {
            linearCode.push(instr);
            pc++;
        }
    }
    
    let finalCode = [];
    for (let instr of linearCode) {
        let op = instr[0];
        if (op === 'JMP' || op === 'JZ') {
            finalCode.push([op, labelMap[instr[1]]]);
        } else {
            finalCode.push(instr);
        }
    }
    return finalCode;
}

// ============================================================================
// 4. VIRTUAL MACHINE RUNTIME
// ============================================================================
class VirtualMachine {
    constructor(code, printFunc) {
        this.code = code;
        this.pc = 0;
        this.stack = [];
        this.variables = {};
        this.printFunc = printFunc;
    }

    run() {
        let instructionLimit = 100000;
        let cycles = 0;
        
        while (this.pc < this.code.length) {
            cycles++;
            if (cycles > instructionLimit) {
                throw new Error("VM execution error: Infinite loop safety limit exceeded!");
            }
            
            let instr = this.code[this.pc];
            let op = instr[0];
            
            if (op === 'PUSH') {
                this.stack.push(instr[1]);
            } else if (op === 'LOAD') {
                let name = instr[1];
                if (!(name in this.variables)) {
                    throw new Error(`Variable undefined: "${name}"`);
                }
                this.stack.push(this.variables[name]);
            } else if (op === 'STORE') {
                let name = instr[1];
                let val = this.stack.pop();
                this.variables[name] = val;
            } else if (op === 'ADD') {
                let b = this.stack.pop();
                let a = this.stack.pop();
                this.stack.push(a + b);
            } else if (op === 'SUB') {
                let b = this.stack.pop();
                let a = this.stack.pop();
                this.stack.push(a - b);
            } else if (op === 'MUL') {
                let b = this.stack.pop();
                let a = this.stack.pop();
                this.stack.push(a * b);
            } else if (op === 'DIV') {
                let b = this.stack.pop();
                let a = this.stack.pop();
                if (b === 0) throw new Error("Division by Zero error!");
                this.stack.push(Math.trunc(a / b));
            } else if (op === 'LT') {
                let b = this.stack.pop();
                let a = this.stack.pop();
                this.stack.push(a < b ? 1 : 0);
            } else if (op === 'GT') {
                let b = this.stack.pop();
                let a = this.stack.pop();
                this.stack.push(a > b ? 1 : 0);
            } else if (op === 'EQ') {
                let b = this.stack.pop();
                let a = this.stack.pop();
                this.stack.push(a === b ? 1 : 0);
            } else if (op === 'JMP') {
                this.pc = instr[1];
                continue;
            } else if (op === 'JZ') {
                let val = this.stack.pop();
                if (val === 0) {
                    this.pc = instr[1];
                    continue;
                }
            } else if (op === 'PRINT') {
                let val = this.stack.pop();
                this.printFunc(val);
            } else if (op === 'HALT') {
                break;
            }
            this.pc++;
        }
    }
}

// ============================================================================
// 5. EDITOR UTILITIES & INTELISENSE (Highlight, Auto-close, Auto-suggest)
// ============================================================================

const editor = document.getElementById('code-editor');
const highlightArea = document.getElementById('highlight-area');
const highlightCode = document.getElementById('highlight-code');
const terminal = document.getElementById('terminal');
const lineNumbers = document.getElementById('line-numbers');
const autocompleteBox = document.getElementById('autocomplete-box');
const autocompleteList = document.getElementById('autocomplete-list');

// কোডের ভেরিয়েবলগুলোকে স্বয়ংক্রিয়ভাবে খুঁজে বের করার স্ক্রিপ্ট (Auto-suggest এর জন্য)
function getDeclaredVariables(code) {
    let regex = /\bint\s+([a-zA-Z_][a-zA-Z0-9_]*)/g;
    let vars = [];
    let match;
    while ((match = regex.exec(code)) !== null) {
        if (!vars.includes(match[1])) {
            vars.push(match[1]);
        }
    }
    return vars;
}

// এডিটর সিনট্যাক্স হাইলাইটার ফাংশন
function highlight(code) {
    // HTML-বান্ধব স্ক্রিপ্টিং থেকে রক্ষা পাওয়ার সুরক্ষা ব্যবস্থা (XSS Protection)
    let html = code
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");

    // Key C keywords
    html = html.replace(/\b(int|if|else|while|print)\b/g, '<span class="text-rose-400 font-bold">$1</span>');
    // Numbers
    html = html.replace(/\b(\d+)\b/g, '<span class="text-amber-400 font-medium">$1</span>');
    // Special Brackets and Operators
    html = html.replace(/([\+\-\*\/=<>;{}()])/g, '<span class="text-sky-400 font-bold">$1</span>');

    // Dynamically highlight declared variables
    let declared = getDeclaredVariables(code);
    if (declared.length > 0) {
        let pattern = new RegExp(`\\b(${declared.join('|')})\\b`, 'g');
        // Ensure keywords are untouched during dynamic styling
        html = html.replace(pattern, (match) => {
            if (['int','if','else','while','print'].includes(match)) return match;
            return `<span class="text-teal-300 font-semibold">${match}</span>`;
        });
    }

    return html;
}

// লাইন নম্বর ও কন্টেন্ট আপডেট
function syncEditor() {
    let code = editor.value;
    highlightCode.innerHTML = highlight(code);
    
    // লাইন নাম্বারিং আপডেট
    let lines = code.split('\n').length;
    let numberList = "";
    for (let i = 1; i <= lines; i++) {
        numberList += i + "\n";
    }
    lineNumbers.textContent = numberList;

    // পজিশন সিংক্রোনাইজেশন
    highlightArea.scrollTop = editor.scrollTop;
    highlightArea.scrollLeft = editor.scrollLeft;

    handleAutocomplete();
}

// কিবোর্ড অটো-ক্লোজিং ফিচার ও ট্যাব সাপোর্ট
editor.addEventListener('keydown', (e) => {
    let start = editor.selectionStart;
    let end = editor.selectionEnd;
    let val = editor.value;

    // ১. ট্যাব কিবোর্ড সাপোর্ট (৪ টি স্পেস ইনসার্ট হবে)
    if (e.key === 'Tab') {
        e.preventDefault();
        editor.value = val.substring(0, start) + "    " + val.substring(end);
        editor.selectionStart = editor.selectionEnd = start + 4;
        syncEditor();
        return;
    }

    // ২. অটো-ক্লোজিং ক্যারেক্টার সাপোর্ট
    const bracketPairs = {
        '(': ')',
        '{': '}',
        '[': ']',
    };

    if (bracketPairs[e.key] !== undefined) {
        e.preventDefault();
        editor.value = val.substring(0, start) + e.key + bracketPairs[e.key] + val.substring(end);
        editor.selectionStart = editor.selectionEnd = start + 1; // cursor-কে মাঝে রাখা হলো
        syncEditor();
    }
});

// স্ক্রলিং সিংক্রোনাইজেশন
editor.addEventListener('scroll', () => {
    highlightArea.scrollTop = editor.scrollTop;
    highlightArea.scrollLeft = editor.scrollLeft;
});

editor.addEventListener('input', syncEditor);

// মোবাইল কিবোর্ড হেল্পার ফাংশন
function insertAtCursor(char) {
    let start = editor.selectionStart;
    let end = editor.selectionEnd;
    let val = editor.value;
    editor.value = val.substring(0, start) + char + val.substring(end);
    editor.selectionStart = editor.selectionEnd = start + char.length;
    editor.focus();
    syncEditor();
}

// ============================================================================
// 6. VARIABLE AUTO-SUGGESTION INTERACTION
// ============================================================================
function handleAutocomplete() {
    let cursor = editor.selectionStart;
    let text = editor.value;
    let textBeforeCursor = text.substring(0, cursor);
    let wordMatch = textBeforeCursor.match(/[a-zA-Z_][a-zA-Z0-9_]*$/);

    if (wordMatch) {
        let currentWord = wordMatch[0];
        let vars = getDeclaredVariables(text);
        let suggestions = vars.filter(v => v.startsWith(currentWord) && v !== currentWord);

        if (suggestions.length > 0) {
            showSuggestions(suggestions, currentWord, cursor);
            return;
        }
    }
    hideSuggestions();
}

function showSuggestions(suggestions, currentWord, cursor) {
    autocompleteList.innerHTML = '';
    
    suggestions.forEach(sug => {
        let btn = document.createElement('button');
        btn.className = "px-3 py-1.5 text-xs text-left hover:bg-slate-800 text-teal-300 font-mono rounded transition-all w-full border-b border-slate-800 last:border-0";
        btn.textContent = sug;
        btn.onclick = () => {
            let val = editor.value;
            let before = val.substring(0, cursor - currentWord.length);
            let after = val.substring(cursor);
            editor.value = before + sug + after;
            editor.selectionStart = editor.selectionEnd = before.length + sug.length;
            syncEditor();
            hideSuggestions();
            editor.focus();
        };
        autocompleteList.appendChild(btn);
    });

    // এডিটরের বটমে এবং ডানপাশে পজিশন করা
    autocompleteBox.classList.remove('hidden');
    autocompleteBox.style.bottom = "40px";
    autocompleteBox.style.left = "40px";
}

function hideSuggestions() {
    autocompleteBox.classList.add('hidden');
}

// ============================================================================
// 7. COMPILER TRIGGERS & SAMPLES
// ============================================================================

const TEMPLATES = {
    fibonacci: `int limit = 10;
int first = 0;
int second = 1;
int temp = 0;
int count = 0;

while (count < limit) {
    print(first);
    temp = first + second;
    first = second;
    second = temp;
    count = count + 1;
}`,
    even_odd: `int num = 15;
int divisor = 2;
int quotient = num / divisor;
int product = quotient * divisor;

if (product == num) {
    print(1); // 1 means Even
} else {
    print(0); // 0 means Odd
}`,
    sum_n: `int limit = 5;
int sum = 0;
int i = 1;

while (i < limit) {
    sum = sum + i;
    i = i + 1;
}
print(sum);`
};

document.getElementById('template-select').onchange = (e) => {
    editor.value = TEMPLATES[e.target.value];
    syncEditor();
};

document.getElementById('clear-btn').onclick = () => {
    terminal.innerHTML = '<div class="text-slate-500">// Terminal cleared.</div>';
};

// কোড রান করার ট্রিগার
document.getElementById('run-btn').onclick = () => {
    let code = editor.value;
    terminal.innerHTML = `<div class="text-blue-400 font-semibold">[1/4] Tokenizing syntax tree...</div>`;
    
    setTimeout(() => {
        try {
            // ১. Lexer
            let tokens = lex(code);
            terminal.innerHTML += `<div class="text-blue-400">[2/4] Parsing syntax nodes... (${tokens.length} tokens resolved)</div>`;
            
            // ২. Parser
            let parser = new Parser(tokens);
            let ast = parser.parse();
            terminal.innerHTML += `<div class="text-blue-400">[3/4] Compiling to VM bytecode...</div>`;
            
            // ৩. Code Gen & Assembly Linker
            let generator = new CodeGenerator();
            let rawInstructions = generator.generate(ast);
            let compiledCode = assemble(rawInstructions);
            terminal.innerHTML += `<div class="text-blue-400">[4/4] Executing compiled instruction block...</div>`;
            terminal.innerHTML += `<div class="text-slate-500">-----------------------------------------</div>`;
            
            // ৪. VM Runtime Execution
            let executionOutput = [];
            let vm = new VirtualMachine(compiledCode, (val) => {
                executionOutput.push(val);
                terminal.innerHTML += `<div class="text-emerald-400 font-bold">&gt; ${val}</div>`;
            });
            
            let start = performance.now();
            vm.run();
            let end = performance.now();
            
            terminal.innerHTML += `<div class="text-slate-500">-----------------------------------------</div>`;
            terminal.innerHTML += `<div class="text-emerald-500 font-semibold">✔ Execution complete in ${(end - start).toFixed(2)}ms.</div>`;
            
        } catch (err) {
            terminal.innerHTML += `<div class="text-rose-500 font-bold mt-2">Error: ${err.message}</div>`;
        }
    }, 100);
};

// ইনিশিয়াল লোড
editor.value = TEMPLATES.fibonacci;
syncEditor();
