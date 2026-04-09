export const getStartCommand = (fileTree) => {
    const pkgJson = fileTree['package.json'];
    
    if (pkgJson && pkgJson.file && pkgJson.file.contents) {
        try {
            const pkg = JSON.parse(pkgJson.file.contents);
            if (pkg.scripts?.dev) {
                return { cmd: 'npm', args: ['run', 'dev'] };
            }
            if (pkg.scripts?.start) {
                return { cmd: 'npm', args: ['start'] };
            }
            if (pkg.main) {
                return { cmd: 'node', args: [pkg.main] };
            }
        } catch (e) {
            console.error("package.json parse error:", e);
        }
    }

    if (fileTree['index.html']) {
        return { cmd: '__static__', args: [] };
    }

    if (fileTree['app.js']) {
        return { cmd: 'node', args: ['app.js'] };
    }
    if (fileTree['index.js']) {
        return { cmd: 'node', args: ['index.js'] };
    }
    if (fileTree['server.js']) {
        return { cmd: 'node', args: ['server.js'] };
    }

    return null;
};

export const buildStaticHtml = (fileTree) => {
    let html = fileTree['index.html']?.file?.contents || '';
    
    if (html) {
        for (const [filename, node] of Object.entries(fileTree)) {
            if (filename.endsWith('.css') && node?.file?.contents) {
                if (html.includes(`href="${filename}"`) || html.includes(`href='./${filename}'`) || html.includes(`href="/${filename}"`)) {
                    html = html.replace(new RegExp(`<link[^>]*href=["']\\.?/?${filename}["'][^>]*>`, 'g'), `<style>${node.file.contents}</style>`);
                } else {
                    if (html.includes('</head>')) {
                        html = html.replace('</head>', `<style>${node.file.contents}</style>\n</head>`);
                    }
                }
            } else if (filename.endsWith('.js') && node?.file?.contents) {
                 if (html.includes(`src="${filename}"`) || html.includes(`src='./${filename}'`) || html.includes(`src="/${filename}"`)) {
                     html = html.replace(new RegExp(`<script[^>]*src=["']\\.?/?${filename}["'][^>]*><\\/script>`, 'g'), `<script>${node.file.contents}</script>`);
                 }
            }
        }
    }

    return html;
};

export const mergeFileTrees = (prevTree, newTree) => {
    if (!prevTree) return newTree || {};
    if (!newTree) return prevTree || {};

    const merged = { ...prevTree };

    for (const key in newTree) {
        if (newTree[key] === null) {
            delete merged[key]; // allow explicit deletion
        } else if (newTree[key].file) {
            merged[key] = { ...newTree[key] };
        } else if (newTree[key].directory) {
            merged[key] = {
                directory: mergeFileTrees(
                    merged[key]?.directory || {},
                    newTree[key].directory
                )
            };
        } else {
            merged[key] = newTree[key];
        }
    }

    return merged;
};
