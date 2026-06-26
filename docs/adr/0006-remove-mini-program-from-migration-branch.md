# Remove the Mini Program From the Migration Branch

The migration will proceed on a dedicated branch without the WeChat Mini Program source or root Mini Program project files. Keeping the old client in-tree would make agents and maintainers continue treating it as an active compatibility target, while the actual direction is to move all mobile work to the new React Native app and remove the historical WeChat runtime dependency.
