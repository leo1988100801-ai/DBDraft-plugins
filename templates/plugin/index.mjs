// DBDraft 插件只导出 tools。每个工具只能根据参数做计算并返回结果，
// 不能联网、读写文件或执行命令；需要的表结构由助手通过参数传进来。

const SNAKE = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/;

const suggest = (name) =>
    name
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .replace(/[\s-]+/g, '_')
        .replace(/_+/g, '_')
        .toLowerCase();

export const tools = [
    {
        name: 'check_names',
        description:
            '检查一批表名或字段名是否符合 snake_case，可选要求表名带指定前缀。返回不合规的名称和建议写法。',
        parameters: {
            names: {
                type: 'array',
                items: { type: 'string' },
                required: true,
                description: '要检查的名称列表',
            },
            kind: {
                type: 'string',
                enum: ['table', 'column'],
                description: '名称类型，默认 column',
            },
            prefix: {
                type: 'string',
                description: '表名必须带的前缀，例如 t_；只在 kind 为 table 时生效',
            },
        },
        async execute({ names, kind = 'column', prefix }) {
            const problems = [];
            for (const name of names) {
                const reasons = [];
                if (!SNAKE.test(name)) reasons.push('不是小写下划线');
                if (kind === 'table' && prefix && !name.startsWith(prefix)) {
                    reasons.push(`缺少前缀 ${prefix}`);
                }
                if (reasons.length) {
                    let fixed = suggest(name);
                    if (kind === 'table' && prefix && !fixed.startsWith(prefix)) {
                        fixed = prefix + fixed;
                    }
                    problems.push(`${name}：${reasons.join('，')}，建议 ${fixed}`);
                }
            }
            return problems.length
                ? `共 ${names.length} 个，${problems.length} 个不合规：\n${problems.join('\n')}`
                : `共 ${names.length} 个，全部合规`;
        },
    },
];
