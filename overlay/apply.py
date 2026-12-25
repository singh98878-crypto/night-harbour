"""Run after `npx cap add android`: icons, dark splash, vibration, version number."""
import os,re,glob,shutil
res='android/app/src/main/res'
shutil.copytree('overlay/res',res,dirs_exist_ok=True)
for f in glob.glob(res+'/drawable*/splash.png'): os.remove(f)
open(res+'/drawable/splash.xml','w').write('<shape xmlns:android="http://schemas.android.com/apk/res/android"><solid android:color="#06122a"/></shape>\n')
def edit(path,old,new):
    s=open(path).read(); assert old in s,(path,old); open(path,'w').write(s.replace(old,new,1))
edit(res+'/values/ic_launcher_background.xml','#FFFFFF','#06122A')
edit('android/app/src/main/AndroidManifest.xml','<uses-permission android:name="android.permission.INTERNET" />',
     '<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.VIBRATE" />')
n=os.environ.get('BUILD_NUMBER','1')
edit('android/app/build.gradle','versionCode 1',f'versionCode {int(n)}')
