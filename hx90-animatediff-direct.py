#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
AnimateDiff Direct Execution Script
YouTube動画生成システム用のAnimateDiff実行スクリプト
"""

import sys
import os
import json
import subprocess
import logging
import tempfile
import shutil
from pathlib import Path
from datetime import datetime

# ログ設定
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(sys.stderr),
        logging.FileHandler('animatediff.log', encoding='utf-8')
    ]
)
logger = logging.getLogger(__name__)

class AnimateDiffGenerator:
    def __init__(self):
        self.temp_dir = None
        self.required_tools = ['ffmpeg']
        
    def check_dependencies(self):
        """必要な依存関係の確認"""
        missing_tools = []
        
        for tool in self.required_tools:
            if not shutil.which(tool):
                missing_tools.append(tool)
        
        if missing_tools:
            raise RuntimeError(f"Missing required tools: {', '.join(missing_tools)}")
        
        logger.info("All dependencies are available")
        return True
    
    def create_temp_directory(self):
        """一時ディレクトリの作成"""
        self.temp_dir = tempfile.mkdtemp(prefix='animatediff_')
        logger.info(f"Created temporary directory: {self.temp_dir}")
        return self.temp_dir
    
    def cleanup_temp_directory(self):
        """一時ディレクトリのクリーンアップ"""
        if self.temp_dir and os.path.exists(self.temp_dir):
            shutil.rmtree(self.temp_dir)
            logger.info(f"Cleaned up temporary directory: {self.temp_dir}")
    
    def generate_placeholder_video(self, title, content, output_path, width, height):
        """プレースホルダー動画の生成（実際のAnimateDiff実装までの代替案）"""
        try:
            # 出力ファイルパス
            output_file = os.path.join(output_path, f"{title}.mp4")
            
            # テキストオーバーレイ用の一時ファイル
            text_file = os.path.join(self.temp_dir, "text_overlay.txt")
            
            # テキストファイルの作成（日本語対応）
            with open(text_file, 'w', encoding='utf-8') as f:
                f.write(f"タイトル: {title}\n\n{content[:200]}...")
            
            # FFmpegコマンドの構築
            cmd = [
                'ffmpeg',
                '-f', 'lavfi',
                '-i', f'color=c=0x1a1a2e:size={width}x{height}:duration=10:rate=30',
                '-vf', f'drawtext=fontfile=C\\:/Windows/Fonts/msgothic.ttc:text=\'{title}\':fontcolor=white:fontsize=48:x=(w-text_w)/2:y=h/3,drawtext=fontfile=C\\:/Windows/Fonts/msgothic.ttc:textfile=\'{text_file}\':fontcolor=lightgray:fontsize=24:x=50:y=h/2',
                '-c:v', 'libx264',
                '-preset', 'medium',
                '-crf', '23',
                '-pix_fmt', 'yuv420p',
                '-t', '10',
                '-y',
                output_file
            ]
            
            logger.info(f"Executing FFmpeg command: {' '.join(cmd)}")
            
            # コマンド実行
            result = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=120,
                cwd=self.temp_dir
            )
            
            if result.returncode == 0:
                logger.info(f"Video generated successfully: {output_file}")
                return {
                    'success': True,
                    'output_file': output_file,
                    'duration': 10,
                    'dimensions': f'{width}x{height}'
                }
            else:
                logger.error(f"FFmpeg error: {result.stderr}")
                return {
                    'success': False,
                    'error': f'FFmpeg execution failed: {result.stderr}'
                }
                
        except subprocess.TimeoutExpired:
            logger.error("Video generation timed out")
            return {
                'success': False,
                'error': 'Video generation timed out after 120 seconds'
            }
        except Exception as e:
            logger.error(f"Error in video generation: {str(e)}")
            return {
                'success': False,
                'error': str(e)
            }
    
    def generate_advanced_video(self, title, content, output_path, width, height):
        """高度な動画生成（実際のAnimateDiff実装時に使用）"""
        # TODO: 実際のAnimateDiff実装をここに追加
        # 現在はプレースホルダー実装を使用
        return self.generate_placeholder_video(title, content, output_path, width, height)
    
    def run(self, title, content, output_path, width, height):
        """メイン実行関数"""
        try:
            # 依存関係の確認
            self.check_dependencies()
            
            # 一時ディレクトリの作成
            self.create_temp_directory()
            
            # 出力ディレクトリの作成
            os.makedirs(output_path, exist_ok=True)
            
            logger.info(f"Starting video generation for: {title}")
            logger.info(f"Content length: {len(content)} characters")
            logger.info(f"Output path: {output_path}")
            logger.info(f"Dimensions: {width}x{height}")
            
            # 動画生成の実行
            result = self.generate_advanced_video(title, content, output_path, width, height)
            
            return result
            
        except Exception as e:
            logger.error(f"Error in AnimateDiff execution: {str(e)}")
            return {
                'success': False,
                'error': str(e)
            }
        finally:
            # クリーンアップ
            self.cleanup_temp_directory()

def main():
    """メイン関数"""
    try:
        if len(sys.argv) != 6:
            logger.error("Usage: python hx90-animatediff-direct.py <title> <content> <output_path> <width> <height>")
            print(json.dumps({
                'success': False,
                'error': 'Invalid arguments. Usage: python hx90-animatediff-direct.py <title> <content> <output_path> <width> <height>'
            }, ensure_ascii=False))
            sys.exit(1)
        
        title = sys.argv[1]
        content = sys.argv[2]
        output_path = sys.argv[3]
        width = int(sys.argv[4])
        height = int(sys.argv[5])
        
        # 入力検証
        if not title or not content:
            raise ValueError("Title and content are required")
        
        if width <= 0 or height <= 0:
            raise ValueError("Width and height must be positive integers")
        
        # AnimateDiff生成器の作成と実行
        generator = AnimateDiffGenerator()
        result = generator.run(title, content, output_path, width, height)
        
        # 結果の出力
        print(json.dumps(result, ensure_ascii=False, indent=2))
        
        if result['success']:
            logger.info("AnimateDiff generation completed successfully")
            sys.exit(0)
        else:
            logger.error(f"AnimateDiff generation failed: {result.get('error', 'Unknown error')}")
            sys.exit(1)
            
    except ValueError as e:
        error_msg = f"Invalid input: {str(e)}"
        logger.error(error_msg)
        print(json.dumps({
            'success': False,
            'error': error_msg
        }, ensure_ascii=False))
        sys.exit(1)
    except Exception as e:
        error_msg = f"Unexpected error: {str(e)}"
        logger.error(error_msg)
        print(json.dumps({
            'success': False,
            'error': error_msg
        }, ensure_ascii=False))
        sys.exit(1)

if __name__ == "__main__":
    main()