/**
 * AnimateDiff実行エラー修正版のserver.js実装例
 * D:\0AWS8\server.jsに適用してください
 */

const express = require('express');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');

// AnimateDiff実行関数の改良版
async function generateVideoWithAnimateDiffSync(title, content, outputPath, width = 1080, height = 1920) {
    return new Promise((resolve, reject) => {
        // パスの設定（実際の環境に合わせて調整）
        const pythonPath = path.join(__dirname, 'python', 'python.exe');
        const scriptPath = path.join(__dirname, 'hx90-animatediff-direct.py');
        
        console.log(`[SERVER] Python path: ${pythonPath}`);
        console.log(`[SERVER] Script path: ${scriptPath}`);
        
        // 事前チェック
        const checks = [
            { path: pythonPath, name: 'Python executable' },
            { path: scriptPath, name: 'AnimateDiff script' }
        ];
        
        for (const check of checks) {
            if (!fs.existsSync(check.path)) {
                const error = `${check.name} not found: ${check.path}`;
                console.error(`[SERVER] ${error}`);
                return reject(new Error(error));
            }
        }
        
        // 出力ディレクトリの作成
        try {
            if (!fs.existsSync(outputPath)) {
                fs.mkdirSync(outputPath, { recursive: true });
                console.log(`[SERVER] Created output directory: ${outputPath}`);
            }
        } catch (dirError) {
            console.error(`[SERVER] Failed to create output directory: ${dirError.message}`);
            return reject(new Error(`Failed to create output directory: ${dirError.message}`));
        }
        
        // コマンドの構築（引数をエスケープ）
        const escapedTitle = title.replace(/"/g, '\\"');
        const escapedContent = content.replace(/"/g, '\\"');
        const command = `"${pythonPath}" "${scriptPath}" "${escapedTitle}" "${escapedContent}" "${outputPath}" ${width} ${height}`;
        
        console.log(`[SERVER] Executing AnimateDiff command: ${command}`);
        console.log(`[SERVER] Working directory: ${__dirname}`);
        
        // プロセス実行
        const child = exec(command, {
            timeout: 600000, // 10分のタイムアウト
            maxBuffer: 1024 * 1024 * 50, // 50MBバッファ
            cwd: __dirname, // 作業ディレクトリを明示的に設定
            env: {
                ...process.env,
                PYTHONIOENCODING: 'utf-8', // Python出力のエンコーディング設定
                PYTHONUNBUFFERED: '1' // Python出力のバッファリングを無効化
            }
        }, (error, stdout, stderr) => {
            console.log(`[SERVER] Process completed`);
            console.log(`[SERVER] Stdout: ${stdout}`);
            console.log(`[SERVER] Stderr: ${stderr}`);
            
            if (error) {
                console.error(`[SERVER] Execution error: ${error.message}`);
                console.error(`[SERVER] Error code: ${error.code}`);
                console.error(`[SERVER] Signal: ${error.signal}`);
                
                // より詳細なエラー情報を提供
                let errorMessage = `AnimateDiff実行失敗: ${error.message}`;
                if (stderr) {
                    errorMessage += `\nStderr: ${stderr}`;
                }
                
                return reject(new Error(errorMessage));
            }
            
            // 標準エラー出力の警告表示（エラーではない場合）
            if (stderr) {
                console.warn(`[SERVER] AnimateDiff stderr (warning): ${stderr}`);
            }
            
            // 結果の解析
            try {
                if (stdout && stdout.trim()) {
                    const result = JSON.parse(stdout.trim());
                    console.log(`[SERVER] Parsed result:`, result);
                    
                    if (result.success) {
                        console.log(`[SERVER] AnimateDiff completed successfully`);
                        resolve({
                            success: true,
                            output_path: outputPath,
                            result: result
                        });
                    } else {
                        console.error(`[SERVER] AnimateDiff failed: ${result.error}`);
                        reject(new Error(`AnimateDiff failed: ${result.error}`));
                    }
                } else {
                    // 出力がない場合の処理
                    console.warn(`[SERVER] No output from AnimateDiff script`);
                    
                    // 出力ファイルの存在確認
                    const expectedOutputs = fs.readdirSync(outputPath).filter(file => file.endsWith('.mp4'));
                    
                    if (expectedOutputs.length > 0) {
                        console.log(`[SERVER] Found output files: ${expectedOutputs.join(', ')}`);
                        resolve({
                            success: true,
                            output_path: outputPath,
                            files: expectedOutputs
                        });
                    } else {
                        reject(new Error('No output generated and no error reported'));
                    }
                }
            } catch (parseError) {
                console.error(`[SERVER] JSON parse error: ${parseError.message}`);
                console.log(`[SERVER] Raw output: ${stdout}`);
                
                // JSON解析に失敗した場合でも、ファイルが生成されていれば成功とみなす
                try {
                    const outputFiles = fs.readdirSync(outputPath).filter(file => file.endsWith('.mp4'));
                    if (outputFiles.length > 0) {
                        console.log(`[SERVER] Found output files despite JSON parse error: ${outputFiles.join(', ')}`);
                        resolve({
                            success: true,
                            output_path: outputPath,
                            files: outputFiles,
                            raw_output: stdout
                        });
                    } else {
                        reject(new Error(`JSON parse failed and no output files found: ${parseError.message}`));
                    }
                } catch (fsError) {
                    reject(new Error(`JSON parse failed and cannot check output directory: ${parseError.message}`));
                }
            }
        });
        
        // プロセスイベントのハンドリング
        child.on('error', (processError) => {
            console.error(`[SERVER] Process error: ${processError.message}`);
            reject(new Error(`Process execution failed: ${processError.message}`));
        });
        
        child.on('exit', (code, signal) => {
            console.log(`[SERVER] Process exited with code ${code} and signal ${signal}`);
        });
        
        // タイムアウト処理
        child.on('timeout', () => {
            console.error(`[SERVER] Process timed out`);
            reject(new Error('AnimateDiff process timed out'));
        });
    });
}

// エラーハンドリング強化版のエンドポイント
app.post('/generate-video', async (req, res) => {
    const startTime = Date.now();
    
    try {
        console.log(`[SERVER] Received video generation request`);
        console.log(`[SERVER] Request body:`, req.body);
        
        const { title, content, width = 1080, height = 1920 } = req.body;
        
        // 入力検証
        if (!title || typeof title !== 'string') {
            return res.status(400).json({
                success: false,
                error: 'Valid title is required'
            });
        }
        
        if (!content || typeof content !== 'string') {
            return res.status(400).json({
                success: false,
                error: 'Valid content is required'
            });
        }
        
        // 数値検証
        const numWidth = parseInt(width);
        const numHeight = parseInt(height);
        
        if (isNaN(numWidth) || isNaN(numHeight) || numWidth <= 0 || numHeight <= 0) {
            return res.status(400).json({
                success: false,
                error: 'Valid width and height are required'
            });
        }
        
        // タイムスタンプ付き出力パス生成
        const now = new Date();
        const timestamp = now.toISOString().replace(/[:.]/g, '').slice(0, 15);
        const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
        
        // 安全なファイル名の生成
        const safeTitle = title.replace(/[<>:"/\\|?*]/g, '_').substring(0, 50);
        const outputPath = path.join(__dirname, 'public', 'single', `${safeTitle}_${dateStr}_${timestamp}`);
        
        console.log(`[SERVER] Starting video generation for: ${title}`);
        console.log(`[SERVER] Content length: ${content.length} characters`);
        console.log(`[SERVER] Dimensions: ${numWidth}x${numHeight}`);
        console.log(`[SERVER] Output path: ${outputPath}`);
        
        // 動画生成の実行
        const result = await generateVideoWithAnimateDiffSync(title, content, outputPath, numWidth, numHeight);
        
        const duration = Date.now() - startTime;
        console.log(`[SERVER] Video generation completed in ${duration}ms`);
        
        res.json({
            success: true,
            title,
            outputPath,
            dimensions: `${numWidth}x${numHeight}`,
            duration: `${duration}ms`,
            result
        });
        
    } catch (error) {
        const duration = Date.now() - startTime;
        console.error(`[SERVER] Video generation error after ${duration}ms:`, error);
        
        // エラーの詳細情報を含むレスポンス
        res.status(500).json({
            success: false,
            error: error.message,
            stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
            timestamp: new Date().toISOString(),
            duration: `${duration}ms`,
            request: {
                title: req.body.title,
                contentLength: req.body.content ? req.body.content.length : 0,
                width: req.body.width,
                height: req.body.height
            }
        });
    }
});

// プロセス全体のエラーハンドリング
process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

module.exports = {
    generateVideoWithAnimateDiffSync
};